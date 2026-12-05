import { SANDBOX_REACH, syntheticMetrics } from '@aca/channels';
import {
  DEFAULT_PRICE_BOOK,
  DEFAULT_WORKLOAD,
  discountText,
  formatPrice,
  PIPELINE_STAGES,
  type PipelineStage,
  priceUsage,
  TEMPLATE_IDS,
  type Usage,
  unitHash,
} from '@aca/core';
import { type Db, type Product, schema } from '@aca/db';
import { writeFakeScript } from '@aca/providers';

const DAY_MS = 86_400_000;
const HISTORY_DAYS = 21;
const REVIEWERS = ['reviewer.an', 'reviewer.binh', 'reviewer.chi'];

type Insert<T extends keyof typeof schema> = (typeof schema)[T] extends { $inferInsert: infer I } ? I : never;

/**
 * Backfills three weeks of operations so analytics have history: daily batches ramping up,
 * realistic failure and rejection rates, review decisions, costs, publications and synthetic
 * channel metrics. Rows are marked through `requestedBy = 'seed:history'` and synthetic metrics.
 */
export async function seedHistory(db: Db, now = new Date()): Promise<number> {
  const products = await db.select().from(schema.products);
  const brands = new Map((await db.select().from(schema.brands)).map((brand) => [brand.id, brand]));
  const channels = await db.select().from(schema.channels);
  const campaigns = await db.select().from(schema.campaigns);
  const media = await db
    .select({
      id: schema.mediaAssets.id,
      productId: schema.mediaAssets.productId,
      kind: schema.mediaAssets.kind,
      key: schema.mediaAssets.storageKey,
    })
    .from(schema.mediaAssets);
  const heroKey = new Map(media.filter((m) => m.key.endsWith('/hero.png')).map((m) => [m.productId, m.key]));
  const music = media.filter((m) => m.kind === 'audio').map((m) => m.id);
  const shotsOf = (productId: string) =>
    media.filter((m) => m.productId === productId && m.kind === 'image').map((m) => m.id);
  const tiktok = channels.find((c) => c.kind === 'tiktok_shop')!;
  const reels = channels.find((c) => c.kind === 'instagram_reels')!;

  const rows = {
    items: [] as Insert<'contentItems'>[],
    runs: [] as Insert<'stageRuns'>[],
    costs: [] as Insert<'costEntries'>[],
    reviews: [] as Insert<'reviews'>[],
    publications: [] as Insert<'publications'>[],
    metrics: [] as Insert<'metricSnapshots'>[],
    audit: [] as Insert<'auditEvents'>[],
    deadLetters: [] as Insert<'deadLetters'>[],
  };

  for (let daysAgo = HISTORY_DAYS; daysAgo >= 1; daysAgo--) {
    const day = startOfDay(now) - daysAgo * DAY_MS;
    const h = (salt: string) => unitHash(`${day}:${salt}`);
    const count = Math.round(6 + (HISTORY_DAYS - daysAgo) * 0.55 + h('count') * 4);
    const campaign = campaigns[daysAgo % campaigns.length]!;
    const [batch] = await db
      .insert(schema.batches)
      .values({
        name: `Daily batch ${new Date(day).toISOString().slice(0, 10)}`,
        campaignId: campaign.id,
        channelId: tiktok.id,
        productIds: [],
        templateIds: TEMPLATE_IDS,
        variantsPerProduct: 1,
        requestedBy: 'seed:history',
        createdAt: new Date(day + 8 * 3_600_000),
      })
      .returning();

    for (let i = 0; i < count; i++) {
      const r = (salt: string) => unitHash(`${day}:${i}:${salt}`);
      const brandProducts = products.filter((p) => p.brandId === campaign.brandId);
      const pool = r('brand') < 0.7 ? brandProducts : products;
      const product = pool[Math.floor(r('product') * pool.length)]!;
      const brand = brands.get(product.brandId)!;
      const channel = r('channel') < 0.8 ? tiktok : reels;
      const templateId = TEMPLATE_IDS[Math.floor(r('template') * TEMPLATE_IDS.length)]!;
      const createdAt = new Date(day + 8 * 3_600_000 + i * 7 * 60_000);
      const id = crypto.randomUUID();
      const outcome = r('outcome');
      const failedStage: PipelineStage | null =
        outcome < 0.04
          ? (['script', 'render', 'render', 'qc'] as const)[Math.floor(r('fail-stage') * 4)]!
          : null;
      const rejected = !failedStage && outcome < 0.2;
      const published = !failedStage && !rejected;

      let cursor = createdAt.getTime();
      let previous = 'script';
      for (const stage of PIPELINE_STAGES) {
        const duration = stageDuration(stage, r(stage));
        const retried = r(`${stage}:retry`) < 0.025;
        if (retried) {
          rows.runs.push(run(id, stage, 1, 'failed', cursor, duration / 2, transientError(stage)));
          cursor += duration / 2 + 4_000;
        }
        const attempt = retried ? 2 : 1;
        if (stage === failedStage) {
          for (let a = attempt; a <= 3; a++) {
            rows.runs.push(run(id, stage, a, 'failed', cursor, duration, transientError(stage)));
            cursor += duration + 5_000 * a;
          }
          rows.deadLetters.push({
            queue: stage,
            itemId: id,
            jobId: `${id}.${stage}.r1`,
            error: transientError(stage),
            payload: { itemId: id, run: 1 },
            attempts: 3,
            createdAt: new Date(cursor),
          });
          rows.audit.push(audit(id, 'stage_failed', stage, 'failed', `worker:${stage}`, cursor));
          break;
        }
        rows.runs.push(run(id, stage, attempt, 'succeeded', cursor, duration));
        cursor += duration;
        const next = PIPELINE_STAGES[PIPELINE_STAGES.indexOf(stage) + 1] ?? 'review';
        rows.audit.push(audit(id, 'stage_succeeded', previous, next, `worker:${stage}`, cursor));
        previous = next;
      }

      const usages: [string, Usage][] = [
        [
          'script',
          {
            kind: 'llm',
            inputTokens: jitter(DEFAULT_WORKLOAD.llmInputTokens, r('llm')),
            outputTokens: jitter(DEFAULT_WORKLOAD.llmOutputTokens, r('llm2')),
          },
        ],
        ['source', { kind: 'vision', images: 9 }],
        ['render', { kind: 'tts', characters: jitter(DEFAULT_WORKLOAD.ttsCharacters, r('tts')) }],
        ['render', { kind: 'render', cpuSeconds: jitter(80, r('cpu')) }],
        ['caption', { kind: 'render', cpuSeconds: jitter(30, r('cpu2')) }],
        ['caption', { kind: 'storage', bytes: jitter(9_000_000, r('bytes')), months: 6 }],
      ];
      if (r('generated') < 0.15) usages.push(['source', { kind: 'image', images: 1 }]);
      const stagesReached = failedStage
        ? PIPELINE_STAGES.slice(0, PIPELINE_STAGES.indexOf(failedStage) + 1)
        : PIPELINE_STAGES;
      for (const [stage, usage] of usages) {
        if (!stagesReached.includes(stage as PipelineStage)) continue;
        const line = priceUsage(usage, DEFAULT_PRICE_BOOK);
        rows.costs.push({
          itemId: id,
          stage,
          kind: line.kind,
          quantity: line.quantity,
          unit: line.unit,
          amountUsd: line.amountUsd,
          estimated: true,
          createdAt: new Date(cursor),
        });
      }

      const state = failedStage ? 'failed' : rejected ? 'rejected' : 'published';
      if (!failedStage) {
        const reviewedAt = Math.max(cursor, day + (10 + r('review-hour') * 6) * 3_600_000);
        const seconds = Math.round(30 + r('review-seconds') * 40);
        const reviewer = REVIEWERS[Math.floor(r('reviewer') * REVIEWERS.length)]!;
        const decision = rejected ? 'reject' : 'approve';
        rows.reviews.push({
          itemId: id,
          decision,
          reviewer,
          seconds,
          reason: rejected ? rejectReason(r('reason')) : null,
          createdAt: new Date(reviewedAt),
        });
        rows.audit.push(
          audit(
            id,
            decision,
            'review',
            rejected ? 'rejected' : 'approved',
            `reviewer:${reviewer}`,
            reviewedAt,
          ),
        );
        const review = priceUsage({ kind: 'review', seconds });
        rows.costs.push({
          itemId: id,
          stage: 'review',
          kind: 'review',
          quantity: seconds,
          unit: 'seconds',
          amountUsd: review.amountUsd,
          estimated: false,
          createdAt: new Date(reviewedAt),
        });

        if (published) {
          const publishedAt = Math.min(
            now.getTime() - 3_600_000,
            day + DAY_MS + (9 + r('slot') * 10) * 3_600_000,
          );
          const publicationId = crypto.randomUUID();
          rows.audit.push(audit(id, 'schedule', 'approved', 'scheduled', 'operator', reviewedAt + 60_000));
          rows.audit.push(
            audit(id, 'published', 'scheduled', 'published', `worker:publish:${channel.kind}`, publishedAt),
          );
          rows.publications.push({
            id: publicationId,
            itemId: id,
            channelId: channel.id,
            status: 'published',
            scheduledAt: new Date(publishedAt),
            publishedAt: new Date(publishedAt),
            externalId: `sbx_${channel.kind}_${Math.floor(unitHash(publicationId) * 1e12).toString(36)}`,
            externalUrl: `https://sandbox.invalid/${channel.kind}`,
            createdAt: new Date(reviewedAt + 60_000),
          });
          for (let t = startOfDay(new Date(publishedAt)); t <= now.getTime(); t += DAY_MS) {
            const dayString = new Date(t).toISOString().slice(0, 10);
            const metrics = syntheticMetrics(
              {
                publicationId,
                publishedAt: new Date(publishedAt),
                day: dayString,
                priceCents: product.priceCents,
                commissionRate: product.commissionRate,
              },
              SANDBOX_REACH[channel.kind as keyof typeof SANDBOX_REACH],
            );
            rows.metrics.push({ publicationId, day: dayString, ...metrics });
          }
        }
      }

      rows.items.push({
        id,
        batchId: batch!.id,
        productId: product.id,
        channelId: channel.id,
        templateId,
        variant: i % 4,
        state,
        script: scriptFor(product, brand.name, templateId, i, channel.kind !== 'file_export'),
        mediaIds:
          failedStage === 'script'
            ? []
            : [...shotsOf(product.id), music[Math.floor(r('music') * music.length)]!],
        risk: Math.round((0.12 + r('risk') * 0.45) * 100) / 100,
        reviewRoute: failedStage ? null : 'human',
        outputs: { thumbnailKey: heroKey.get(product.id) },
        durationSec: Math.round((13 + r('duration') * 6) * 10) / 10,
        failure: failedStage
          ? {
              stage: failedStage,
              message: transientError(failedStage),
              permanent: false,
              at: new Date(cursor).toISOString(),
            }
          : null,
        createdAt,
        updatedAt: new Date(cursor),
      });
    }
  }

  await insertChunks(db, schema.contentItems, rows.items);
  await insertChunks(db, schema.stageRuns, rows.runs);
  await insertChunks(db, schema.costEntries, rows.costs);
  await insertChunks(db, schema.reviews, rows.reviews);
  await insertChunks(db, schema.publications, rows.publications);
  await insertChunks(db, schema.metricSnapshots, rows.metrics);
  await insertChunks(db, schema.auditEvents, rows.audit);
  await insertChunks(db, schema.deadLetters, rows.deadLetters);
  return rows.items.length;
}

function scriptFor(
  product: Product,
  brandName: string,
  templateId: string,
  variant: number,
  disclosure: boolean,
) {
  return writeFakeScript({
    brand: { name: brandName, voice: '' },
    product: {
      title: product.title,
      category: product.category,
      price: formatPrice(product.priceCents, product.currency),
      discount: discountText(product.priceCents, product.compareAtCents),
      features: product.features,
      claims: product.claims,
    },
    templateId,
    variant,
    disclosure: disclosure ? '#ad' : null,
    maxHashtags: 5,
  });
}

function stageDuration(stage: PipelineStage, r: number): number {
  const base = { script: 6_000, source: 1_500, compliance: 300, render: 38_000, caption: 14_000, qc: 6_000 }[
    stage
  ];
  return Math.round(base * (0.7 + r * 0.7));
}

function transientError(stage: PipelineStage): string {
  return {
    script: 'Provider returned 429: rate limit exceeded',
    source: 'Storage read timed out',
    compliance: 'Database connection reset',
    render: 'ffmpeg exited with 137: killed (out of memory)',
    caption: 'ffmpeg exited with 1: overlay input missing',
    qc: 'ffprobe timed out',
  }[stage];
}

function rejectReason(r: number): string {
  const reasons = [
    'Product colour in the shot does not match the listing',
    'Hook overpromises, sounds like a guarantee',
    'Caption timing drifts on beat 2',
    'Music too loud under the voice-over',
    'Wrong variant shown for this SKU',
  ];
  return reasons[Math.floor(r * reasons.length)]!;
}

function run(
  itemId: string,
  stage: string,
  attempt: number,
  status: 'succeeded' | 'failed',
  at: number,
  durationMs: number,
  error?: string,
) {
  const ms = Math.round(durationMs);
  return {
    itemId,
    stage,
    run: 1,
    attempt,
    status,
    startedAt: new Date(at),
    finishedAt: new Date(at + ms),
    durationMs: ms,
    error: error ?? null,
  };
}

function audit(
  entityId: string,
  action: string,
  fromState: string,
  toState: string,
  actor: string,
  at: number,
) {
  return { entity: 'content_item', entityId, action, fromState, toState, actor, createdAt: new Date(at) };
}

function jitter(value: number, r: number): number {
  return Math.round(value * (0.8 + r * 0.4));
}

function startOfDay(date: Date): number {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

async function insertChunks<T>(db: Db, table: Parameters<Db['insert']>[0], values: T[]): Promise<void> {
  for (let i = 0; i < values.length; i += 500) {
    await db.insert(table).values(values.slice(i, i + 500) as never);
  }
}
