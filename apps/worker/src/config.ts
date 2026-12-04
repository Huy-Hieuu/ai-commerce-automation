import type { QueueName } from '@aca/core';
import { parseReviewPolicy } from '@aca/core';
import { ALL_QUEUES } from '@aca/queue';
import { z } from 'zod';

const Env = z.object({
  DATABASE_URL: z.string().url(),
  REDIS_URL: z.string().url(),
  REVIEW_POLICY: z.string().optional(),
  /** Comma-separated queues this process serves, or "all". */
  WORKER_QUEUES: z.string().default('all'),
  WEBHOOK_URL: z.string().url().optional().or(z.literal('')),
  LOG_LEVEL: z.string().default('info'),
});

export type WorkerConfig = ReturnType<typeof loadConfig>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env) {
  const parsed = Env.parse(env);
  const queues =
    parsed.WORKER_QUEUES === 'all'
      ? [...ALL_QUEUES]
      : parsed.WORKER_QUEUES.split(',').map((name) => {
          const queue = name.trim() as QueueName;
          if (!ALL_QUEUES.includes(queue)) throw new Error(`Unknown queue "${name}" in WORKER_QUEUES`);
          return queue;
        });
  return {
    databaseUrl: parsed.DATABASE_URL,
    redisUrl: parsed.REDIS_URL,
    reviewPolicy: parseReviewPolicy(parsed.REVIEW_POLICY),
    queues,
    webhookUrl: parsed.WEBHOOK_URL || null,
    logLevel: parsed.LOG_LEVEL,
    /** WORKER_CONCURRENCY_<QUEUE> overrides the stage policy default. */
    concurrency: (queue: QueueName, fallback: number) =>
      Number(env[`WORKER_CONCURRENCY_${queue.toUpperCase()}`] ?? fallback),
  };
}
