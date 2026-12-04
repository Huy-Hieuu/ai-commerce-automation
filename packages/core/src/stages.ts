/**
 * Pipeline stages, in order. Every content item walks these stages one by one;
 * each stage is an idempotent job on its own queue.
 */
export const PIPELINE_STAGES = ['script', 'source', 'compliance', 'render', 'caption', 'qc'] as const;
export type PipelineStage = (typeof PIPELINE_STAGES)[number];

/** Queues that are not part of the linear pipeline but share the same job runtime. */
export const SERVICE_QUEUES = ['publish', 'metrics', 'webhook'] as const;
export type ServiceQueue = (typeof SERVICE_QUEUES)[number];

export type QueueName = PipelineStage | ServiceQueue;

export interface StagePolicy {
  /** Hard timeout for one attempt. The job is aborted and counted as a failed attempt. */
  timeoutMs: number;
  /** Total attempts including the first one. After the last one the job is dead-lettered. */
  attempts: number;
  /** Base delay for exponential backoff between attempts. */
  backoffMs: number;
  /** Default jobs in flight per worker process. IO-bound stages run wide, CPU-bound stages narrow. */
  concurrency: number;
}

export const STAGE_POLICIES: Record<QueueName, StagePolicy> = {
  script: { timeoutMs: 60_000, attempts: 4, backoffMs: 2_000, concurrency: 16 },
  source: { timeoutMs: 30_000, attempts: 3, backoffMs: 1_000, concurrency: 16 },
  compliance: { timeoutMs: 30_000, attempts: 3, backoffMs: 1_000, concurrency: 16 },
  render: { timeoutMs: 240_000, attempts: 3, backoffMs: 5_000, concurrency: 2 },
  caption: { timeoutMs: 180_000, attempts: 3, backoffMs: 5_000, concurrency: 2 },
  qc: { timeoutMs: 90_000, attempts: 3, backoffMs: 2_000, concurrency: 4 },
  publish: { timeoutMs: 60_000, attempts: 5, backoffMs: 10_000, concurrency: 4 },
  metrics: { timeoutMs: 60_000, attempts: 5, backoffMs: 10_000, concurrency: 4 },
  webhook: { timeoutMs: 15_000, attempts: 6, backoffMs: 5_000, concurrency: 8 },
};

export const STAGE_LABELS: Record<PipelineStage, string> = {
  script: 'Script',
  source: 'Sourcing',
  compliance: 'Compliance',
  render: 'Render',
  caption: 'Captions',
  qc: 'Auto QC',
};

export function nextStage(stage: PipelineStage): PipelineStage | null {
  const index = PIPELINE_STAGES.indexOf(stage);
  return PIPELINE_STAGES[index + 1] ?? null;
}

export function isPipelineStage(value: string): value is PipelineStage {
  return (PIPELINE_STAGES as readonly string[]).includes(value);
}
