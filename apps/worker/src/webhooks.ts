import type { WebhookJob } from '@aca/queue';
import type { Job } from 'bullmq';
import type { Deps } from './context.ts';

export type WebhookEvent =
  | 'item.ready_for_review'
  | 'item.approved'
  | 'item.failed'
  | 'item.published'
  | 'batch.completed';

/** Queues an outbound webhook when WEBHOOK_URL is set. Delivery retries on its own queue (ADR 008). */
export async function emit(deps: Deps, event: WebhookEvent, payload: Record<string, unknown>): Promise<void> {
  if (!deps.webhookUrl) return;
  await deps.queues.enqueueWebhook({ event, payload, at: new Date().toISOString() });
}

export async function deliverWebhook(deps: Deps, job: Job<WebhookJob>): Promise<void> {
  if (!deps.webhookUrl) return;
  const response = await fetch(deps.webhookUrl, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-aca-event': job.data.event,
      'x-aca-delivery': String(job.id),
    },
    body: JSON.stringify({ event: job.data.event, at: job.data.at, data: job.data.payload }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Webhook ${job.data.event} got ${response.status}`);
}
