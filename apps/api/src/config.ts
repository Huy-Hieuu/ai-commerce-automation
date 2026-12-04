import { z } from 'zod';

const Env = z.object({
  DATABASE_URL: z.string().url(),
  REDIS_URL: z.string().url(),
  API_PORT: z.coerce.number().int().default(3000),
  API_HOST: z.string().default('0.0.0.0'),
  /** When set, every mutating request needs `x-api-key`. */
  API_KEY: z.string().optional(),
  /** Seeds demo brands, products, media and history into an empty database on startup. */
  DEMO_SEED: z
    .enum(['true', 'false'])
    .default('true')
    .transform((value) => value === 'true'),
  /** Daily machine-spend ceiling in USD. New batches are refused past it. 0 disables the check. */
  DAILY_BUDGET_USD: z.coerce.number().min(0).default(50),
  WEBHOOK_URL: z.string().url().optional().or(z.literal('')),
  LOG_LEVEL: z.string().default('info'),
});

export type ApiConfig = ReturnType<typeof loadConfig>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env) {
  const parsed = Env.parse(env);
  return {
    databaseUrl: parsed.DATABASE_URL,
    redisUrl: parsed.REDIS_URL,
    port: parsed.API_PORT,
    host: parsed.API_HOST,
    apiKey: parsed.API_KEY || null,
    demoSeed: parsed.DEMO_SEED,
    dailyBudgetUsd: parsed.DAILY_BUDGET_USD,
    webhookUrl: parsed.WEBHOOK_URL || null,
    logLevel: parsed.LOG_LEVEL,
  };
}
