import type { Db } from '@aca/db';
import type { Queues } from '@aca/queue';
import type { Storage } from '@aca/storage';
import type { ApiConfig } from './config.ts';

export interface ApiDeps {
  db: Db;
  queues: Queues;
  storage: Storage;
  config: ApiConfig;
}

/** Queues an outbound webhook (delivered by the worker) when WEBHOOK_URL is configured. */
export async function emitWebhook(
  deps: ApiDeps,
  event: string,
  payload: Record<string, unknown>,
): Promise<void> {
  if (!deps.config.webhookUrl) return;
  await deps.queues.enqueueWebhook({ event, payload, at: new Date().toISOString() });
}
