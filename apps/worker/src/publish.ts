import { PublishRejectedError } from '@aca/channels';
import { applyTransition, schema } from '@aca/db';
import type { PublishJob } from '@aca/queue';
import { type Job, UnrecoverableError } from 'bullmq';
import { eq } from 'drizzle-orm';
import type { Deps } from './context.ts';
import { emit } from './webhooks.ts';

/** Publishes one scheduled item through its channel adapter. Idempotent: only acts on `scheduled`. */
export async function publishJob(deps: Deps, job: Job<PublishJob>): Promise<string> {
  const [row] = await deps.db
    .select({
      publication: schema.publications,
      item: schema.contentItems,
      product: schema.products,
      channel: schema.channels,
    })
    .from(schema.publications)
    .innerJoin(schema.contentItems, eq(schema.contentItems.id, schema.publications.itemId))
    .innerJoin(schema.products, eq(schema.products.id, schema.contentItems.productId))
    .innerJoin(schema.channels, eq(schema.channels.id, schema.publications.channelId))
    .where(eq(schema.publications.id, job.data.publicationId));
  if (!row || row.publication.status !== 'scheduled' || row.item.state !== 'scheduled') return 'stale';
  const { publication, item, product, channel } = row;

  try {
    const result = await deps.channels[channel.kind].publish(
      {
        publicationId: publication.id,
        channel: { id: channel.id, kind: channel.kind, name: channel.name },
        item: {
          id: item.id,
          caption: item.script!.caption,
          hashtags: item.script!.hashtags,
          durationSec: item.durationSec ?? 0,
          videoKey: item.outputs.videoKey!,
          thumbnailKey: item.outputs.thumbnailKey!,
          captionsKey: item.outputs.captionsKey!,
        },
        product: { sku: product.sku, title: product.title, affiliateUrl: product.affiliateUrl },
      },
      AbortSignal.timeout(55_000),
    );
    await deps.db.transaction(async (tx) => {
      await tx
        .update(schema.publications)
        .set({
          status: 'published',
          publishedAt: new Date(),
          externalId: result.externalId,
          externalUrl: result.externalUrl,
          error: null,
        })
        .where(eq(schema.publications.id, publication.id));
      await applyTransition(tx, {
        itemId: item.id,
        from: 'scheduled',
        run: item.run,
        event: { type: 'published' },
        actor: `worker:publish:${channel.kind}`,
        audit: { publicationId: publication.id, externalId: result.externalId },
      });
    });
    await emit(deps, 'item.published', {
      itemId: item.id,
      publicationId: publication.id,
      channel: channel.kind,
      ...result,
    });
    await deps.queues.enqueueMetrics({ publicationId: publication.id });
    return 'published';
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const permanent = error instanceof PublishRejectedError;
    if (permanent || job.attemptsMade + 1 >= (job.opts.attempts ?? 1)) {
      await deps.db.transaction(async (tx) => {
        await tx
          .update(schema.publications)
          .set({ status: 'failed', error: message })
          .where(eq(schema.publications.id, publication.id));
        await applyTransition(tx, {
          itemId: item.id,
          from: 'scheduled',
          run: item.run,
          event: { type: 'publish_failed' },
          actor: `worker:publish:${channel.kind}`,
          patch: { failure: { stage: 'publish', message, permanent, at: new Date().toISOString() } },
          audit: { publicationId: publication.id, error: message },
        });
        await tx.insert(schema.deadLetters).values({
          queue: 'publish',
          itemId: item.id,
          publicationId: publication.id,
          jobId: String(job.id),
          error: message,
          payload: { ...job.data },
          attempts: job.attemptsMade + 1,
        });
      });
      await emit(deps, 'item.failed', { itemId: item.id, stage: 'publish', error: message });
    }
    throw permanent ? new UnrecoverableError(message) : error;
  }
}
