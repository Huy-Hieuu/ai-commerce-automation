import {
  PIPELINE_STAGES,
  type PipelineStage,
  type QueueName,
  SERVICE_QUEUES,
  STAGE_POLICIES,
} from '@aca/core';
import { type JobsOptions, Queue } from 'bullmq';
import { Redis } from 'ioredis';

export const ALL_QUEUES: readonly QueueName[] = [...PIPELINE_STAGES, ...SERVICE_QUEUES];

export interface StageJob {
  itemId: string;
  run: number;
}
export interface PublishJob {
  publicationId: string;
}
export interface MetricsJob {
  publicationId?: string;
}
export interface WebhookJob {
  event: string;
  payload: Record<string, unknown>;
  at: string;
}

export function createRedis(url: string): Redis {
  // BullMQ requires maxRetriesPerRequest = null for blocking connections.
  return new Redis(url, { maxRetriesPerRequest: null });
}

/** Job ids make enqueueing idempotent: the same item, stage and run is never queued twice. */
export function stageJobId(itemId: string, stage: PipelineStage, run: number): string {
  return `${itemId}.${stage}.r${run}`;
}

export function jobOptions(queue: QueueName, overrides: JobsOptions = {}): JobsOptions {
  const policy = STAGE_POLICIES[queue];
  return {
    attempts: policy.attempts,
    backoff: { type: 'exponential', delay: policy.backoffMs },
    removeOnComplete: { age: 3_600, count: 2_000 },
    removeOnFail: { age: 7 * 86_400 },
    ...overrides,
  };
}

/** One BullMQ queue per stage and service queue, created lazily over a shared connection. */
export class Queues {
  private readonly queues = new Map<QueueName, Queue>();

  constructor(private readonly connection: Redis) {}

  get(name: QueueName): Queue {
    let queue = this.queues.get(name);
    if (!queue) {
      queue = new Queue(name, { connection: this.connection });
      this.queues.set(name, queue);
    }
    return queue;
  }

  enqueueStage(stage: PipelineStage, job: StageJob): Promise<unknown> {
    const jobId = stageJobId(job.itemId, stage, job.run);
    return this.get(stage).add(stage, job, jobOptions(stage, { jobId }));
  }

  enqueuePublish(job: PublishJob, delayMs = 0): Promise<unknown> {
    // No fixed job id: the processor only acts on publications still in `scheduled`, so duplicates are harmless.
    return this.get('publish').add('publish', job, jobOptions('publish', { delay: delayMs }));
  }

  enqueueMetrics(job: MetricsJob = {}): Promise<unknown> {
    return this.get('metrics').add('metrics', job, jobOptions('metrics'));
  }

  enqueueWebhook(job: WebhookJob): Promise<unknown> {
    return this.get('webhook').add(job.event, job, jobOptions('webhook'));
  }

  async counts(): Promise<Record<string, Record<string, number>>> {
    const entries = await Promise.all(
      ALL_QUEUES.map(async (name) => [
        name,
        await this.get(name).getJobCounts('waiting', 'active', 'delayed', 'failed', 'completed'),
      ]),
    );
    return Object.fromEntries(entries);
  }

  async close(): Promise<void> {
    await Promise.all([...this.queues.values()].map((queue) => queue.close()));
  }
}
