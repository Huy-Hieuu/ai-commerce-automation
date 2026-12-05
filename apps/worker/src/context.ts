import type { ChannelAdapter } from '@aca/channels';
import type { ChannelKind, ReviewPolicy } from '@aca/core';
import type { Db } from '@aca/db';
import type { Providers } from '@aca/providers';
import type { Queues } from '@aca/queue';
import type { Storage } from '@aca/storage';
import type { Logger } from 'pino';

/** Everything a job needs, built once per process in main.ts. */
export interface Deps {
  db: Db;
  queues: Queues;
  storage: Storage;
  providers: Providers;
  channels: Record<ChannelKind, ChannelAdapter>;
  reviewPolicy: ReviewPolicy;
  webhookUrl: string | null;
  log: Logger;
}
