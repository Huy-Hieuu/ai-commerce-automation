import { schema } from '@aca/db';
import type { MetricsJob } from '@aca/queue';
import type { Job } from 'bullmq';
import { and, eq, isNotNull, sql } from 'drizzle-orm';
import type { Deps } from './context.ts';

const DAY_MS = 86_400_000;

/**
 * Pulls daily metrics for one publication, or for every published one when no id is given
 * (hourly sweep). Upserts one row per publication and day, so re-runs are harmless.
 */
export async function metricsJob(deps: Deps, job: Job<MetricsJob>): Promise<number> {
  const rows = await deps.db
    .select({ publication: schema.publications, channel: schema.channels, product: schema.products })
    .from(schema.publications)
    .innerJoin(schema.channels, eq(schema.channels.id, schema.publications.channelId))
    .innerJoin(schema.contentItems, eq(schema.contentItems.id, schema.publications.itemId))
    .innerJoin(schema.products, eq(schema.products.id, schema.contentItems.productId))
    .where(
      and(
        eq(schema.publications.status, 'published'),
        isNotNull(schema.publications.publishedAt),
        job.data.publicationId ? eq(schema.publications.id, job.data.publicationId) : undefined,
      ),
    );

  let written = 0;
  const today = Date.now();
  for (const { publication, channel, product } of rows) {
    const values = [];
    for (let t = startOfDay(publication.publishedAt!); t <= today; t += DAY_MS) {
      const day = new Date(t).toISOString().slice(0, 10);
      const metrics = await deps.channels[channel.kind].dailyMetrics({
        publicationId: publication.id,
        publishedAt: publication.publishedAt!,
        day,
        priceCents: product.priceCents,
        commissionRate: product.commissionRate,
      });
      values.push({ publicationId: publication.id, day, ...metrics });
    }
    if (values.length === 0) continue;
    await deps.db
      .insert(schema.metricSnapshots)
      .values(values)
      .onConflictDoUpdate({
        target: [schema.metricSnapshots.publicationId, schema.metricSnapshots.day],
        set: {
          views: sql`excluded.views`,
          clicks: sql`excluded.clicks`,
          orders: sql`excluded.orders`,
          gmvCents: sql`excluded.gmv_cents`,
          commissionCents: sql`excluded.commission_cents`,
          settledCommissionCents: sql`excluded.settled_commission_cents`,
        },
      });
    written += values.length;
  }
  return written;
}

function startOfDay(date: Date): number {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}
