import { createChannelAdapters } from '@aca/channels';
import { isPipelineStage, type QueueName, STAGE_POLICIES } from '@aca/core';
import { createDb, runMigrations } from '@aca/db';
import { createProviders } from '@aca/providers';
import { createRedis, Queues } from '@aca/queue';
import { storageFromEnv } from '@aca/storage';
import { type Job, Worker } from 'bullmq';
import pino from 'pino';
import { loadConfig } from './config.ts';
import type { Deps } from './context.ts';
import { metricsJob } from './metrics.ts';
import { publishJob } from './publish.ts';
import { reconcile } from './reconciler.ts';
import { stageProcessor } from './stage-runner.ts';
import { STAGE_HANDLERS } from './stages/index.ts';
import { deliverWebhook } from './webhooks.ts';

const RECONCILE_EVERY_MS = 60_000;
const METRICS_SWEEP_EVERY_MS = 3_600_000;

const config = loadConfig();
const log = pino({ level: config.logLevel, base: { service: 'worker' } });

await runMigrations(config.databaseUrl);
const { db, close: closeDb } = createDb(config.databaseUrl);
const queueConnection = createRedis(config.redisUrl);
const storage = storageFromEnv();
await storage.ensureBucket();

const deps: Deps = {
  db,
  queues: new Queues(queueConnection),
  storage,
  providers: createProviders(),
  channels: createChannelAdapters(storage),
  reviewPolicy: config.reviewPolicy,
  webhookUrl: config.webhookUrl,
  log,
};

function processorFor(queue: QueueName): (job: Job) => Promise<unknown> {
  if (isPipelineStage(queue)) return stageProcessor(queue, STAGE_HANDLERS[queue], deps);
  if (queue === 'publish') return (job) => publishJob(deps, job);
  if (queue === 'metrics') return (job) => metricsJob(deps, job);
  return (job) => deliverWebhook(deps, job);
}

const workers = config.queues.map((queue) => {
  const worker = new Worker(queue, processorFor(queue), {
    connection: createRedis(config.redisUrl),
    concurrency: config.concurrency(queue, STAGE_POLICIES[queue].concurrency),
    // Long renders keep their lock; a crashed worker's job is re-delivered after this.
    lockDuration: Math.max(30_000, STAGE_POLICIES[queue].timeoutMs),
  });
  worker.on('error', (error) => log.error({ queue, err: error.message }, 'worker error'));
  return worker;
});
log.info({ queues: config.queues, reviewPolicy: config.reviewPolicy.mode }, 'worker started');

// Only processes that serve the metrics queue own the scheduled jobs, so they are not duplicated.
let reconcileTimer: NodeJS.Timeout | undefined;
if (config.queues.includes('metrics')) {
  await deps.queues
    .get('metrics')
    .upsertJobScheduler('metrics-sweep', { every: METRICS_SWEEP_EVERY_MS }, { name: 'metrics', data: {} });
  reconcileTimer = setInterval(() => {
    reconcile(deps).catch((error) => log.error({ err: error.message }, 'reconciler failed'));
  }, RECONCILE_EVERY_MS);
}

async function shutdown(signal: string) {
  log.info({ signal }, 'shutting down');
  clearInterval(reconcileTimer);
  await Promise.all(workers.map((worker) => worker.close()));
  await deps.queues.close();
  queueConnection.disconnect();
  await closeDb();
  process.exit(0);
}
process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
