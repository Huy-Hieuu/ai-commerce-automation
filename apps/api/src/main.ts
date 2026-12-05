import { createDb, runMigrations } from '@aca/db';
import { createRedis, Queues } from '@aca/queue';
import { storageFromEnv } from '@aca/storage';
import { loadConfig } from './config.ts';
import type { ApiDeps } from './deps.ts';
import { seedIfEmpty } from './seed/index.ts';
import { buildServer } from './server.ts';

const config = loadConfig();
await runMigrations(config.databaseUrl);

const { db, close } = createDb(config.databaseUrl);
const redis = createRedis(config.redisUrl);
const storage = storageFromEnv();
await storage.ensureBucket();

const deps: ApiDeps = { db, queues: new Queues(redis), storage, config };
const app = await buildServer(deps);

if (config.demoSeed) await seedIfEmpty(deps, (message) => app.log.info(message));

await app.listen({ port: config.port, host: config.host });

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.on(signal, async () => {
    await app.close();
    await deps.queues.close();
    redis.disconnect();
    await close();
    process.exit(0);
  });
}
