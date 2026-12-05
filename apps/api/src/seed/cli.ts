import { createDb, runMigrations } from '@aca/db';
import { createRedis, Queues } from '@aca/queue';
import { storageFromEnv } from '@aca/storage';
import { loadConfig } from '../config.ts';
import { seedIfEmpty } from './index.ts';

/** `pnpm --filter @aca/api seed`: seeds an empty database without starting the server. */
const config = loadConfig();
await runMigrations(config.databaseUrl);
const { db, close } = createDb(config.databaseUrl);
const redis = createRedis(config.redisUrl);
const storage = storageFromEnv();
await storage.ensureBucket();
const seeded = await seedIfEmpty({ db, queues: new Queues(redis), storage, config }, console.log);
if (!seeded) console.log('Database already has data; nothing to seed');
redis.disconnect();
await close();
