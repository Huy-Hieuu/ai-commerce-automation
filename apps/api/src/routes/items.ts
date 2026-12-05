import { ITEM_STATES, userActions } from '@aca/core';
import { schema } from '@aca/db';
import { and, asc, desc, eq, inArray, type SQL, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { App } from '../app-type.ts';
import {
  approve,
  EditSchema,
  edit,
  ReviewSchema,
  reject,
  retry,
  ScheduleSchema,
  schedule,
} from '../commands/item-actions.ts';
import type { ApiDeps } from '../deps.ts';
import { notFound } from '../http-errors.ts';

const Id = z.object({ id: z.string().uuid() });

export function registerItemRoutes(app: App, deps: ApiDeps) {
  app.get(
    '/items',
    {
      schema: {
        tags: ['items'],
        summary: 'Content items, newest first. `state` accepts a comma-separated list.',
        querystring: z.object({
          state: z.string().optional(),
          batchId: z.string().uuid().optional(),
          productId: z.string().uuid().optional(),
          limit: z.coerce.number().int().min(1).max(500).default(100),
        }),
      },
    },
    async (request) => {
      const { state, batchId, productId, limit } = request.query;
      const filters: SQL[] = [];
      if (state) {
        const states = state
          .split(',')
          .filter((s): s is (typeof ITEM_STATES)[number] => (ITEM_STATES as readonly string[]).includes(s));
        filters.push(inArray(schema.contentItems.state, states));
      }
      if (batchId) filters.push(eq(schema.contentItems.batchId, batchId));
      if (productId) filters.push(eq(schema.contentItems.productId, productId));
      const rows = await deps.db
        .select({
          item: schema.contentItems,
          product: {
            title: schema.products.title,
            category: schema.products.category,
            sku: schema.products.sku,
          },
          brand: { name: schema.brands.name, accentColor: schema.brands.accentColor },
          batch: { name: schema.batches.name },
          /** Where the latest publication went; the batch channel can differ from the one used to publish. */
          publishedTo: sql<
            string | null
          >`(select c.kind from publications p join channels c on c.id = p.channel_id
            where p.item_id = ${schema.contentItems.id} order by p.created_at desc limit 1)`,
          externalId: sql<string | null>`(select p.external_id from publications p
            where p.item_id = ${schema.contentItems.id} order by p.created_at desc limit 1)`,
        })
        .from(schema.contentItems)
        .innerJoin(schema.products, eq(schema.products.id, schema.contentItems.productId))
        .innerJoin(schema.brands, eq(schema.brands.id, schema.products.brandId))
        .innerJoin(schema.batches, eq(schema.batches.id, schema.contentItems.batchId))
        .where(filters.length ? and(...filters) : undefined)
        .orderBy(desc(schema.contentItems.updatedAt))
        .limit(limit);
      return rows.map(({ item, ...rest }) => ({ ...summarise(item), ...rest }));
    },
  );

  app.get('/items/:id', { schema: { tags: ['items'], params: Id } }, async (request) => {
    const { id } = request.params;
    const [row] = await deps.db
      .select({
        item: schema.contentItems,
        product: schema.products,
        brand: schema.brands,
        channel: schema.channels,
      })
      .from(schema.contentItems)
      .innerJoin(schema.products, eq(schema.products.id, schema.contentItems.productId))
      .innerJoin(schema.brands, eq(schema.brands.id, schema.products.brandId))
      .innerJoin(schema.channels, eq(schema.channels.id, schema.contentItems.channelId))
      .where(eq(schema.contentItems.id, id));
    if (!row) throw notFound('Item');
    const [timeline, stageRuns, costs, reviews, publications, media] = await Promise.all([
      deps.db
        .select()
        .from(schema.auditEvents)
        .where(and(eq(schema.auditEvents.entity, 'content_item'), eq(schema.auditEvents.entityId, id)))
        .orderBy(asc(schema.auditEvents.createdAt)),
      deps.db
        .select()
        .from(schema.stageRuns)
        .where(eq(schema.stageRuns.itemId, id))
        .orderBy(asc(schema.stageRuns.startedAt)),
      deps.db
        .select()
        .from(schema.costEntries)
        .where(eq(schema.costEntries.itemId, id))
        .orderBy(asc(schema.costEntries.createdAt)),
      deps.db
        .select()
        .from(schema.reviews)
        .where(eq(schema.reviews.itemId, id))
        .orderBy(asc(schema.reviews.createdAt)),
      deps.db
        .select()
        .from(schema.publications)
        .where(eq(schema.publications.itemId, id))
        .orderBy(asc(schema.publications.createdAt)),
      row.item.mediaIds.length
        ? deps.db.select().from(schema.mediaAssets).where(inArray(schema.mediaAssets.id, row.item.mediaIds))
        : Promise.resolve([]),
    ]);
    return {
      ...row.item,
      actions: userActions(row.item.state),
      product: row.product,
      brand: row.brand,
      channel: row.channel,
      media,
      timeline,
      stageRuns,
      costs,
      costTotalUsd: costs.reduce((sum, cost) => sum + cost.amountUsd, 0),
      reviews,
      publications,
    };
  });

  app.post(
    '/items/:id/approve',
    { schema: { tags: ['review'], params: Id, body: ReviewSchema } },
    (request) => approve(deps, request.params.id, request.body),
  );
  app.post('/items/:id/reject', { schema: { tags: ['review'], params: Id, body: ReviewSchema } }, (request) =>
    reject(deps, request.params.id, request.body),
  );
  app.post(
    '/items/:id/edit',
    {
      schema: {
        tags: ['review'],
        summary: 'Replace the script and re-run compliance, render, captions and QC',
        params: Id,
        body: EditSchema,
      },
    },
    (request) => edit(deps, request.params.id, request.body),
  );
  app.post(
    '/items/:id/retry',
    {
      schema: {
        tags: ['ops'],
        params: Id,
        body: z.object({ actor: z.string().default('operator') }).default({}),
      },
    },
    (request) => retry(deps, request.params.id, request.body.actor),
  );
  app.post(
    '/items/:id/schedule',
    { schema: { tags: ['publishing'], params: Id, body: ScheduleSchema } },
    (request) => schedule(deps, request.params.id, request.body),
  );

  app.post(
    '/items/bulk',
    {
      schema: {
        tags: ['review', 'publishing'],
        summary: 'Apply approve or schedule to many items; returns per-item results',
        body: z.object({
          action: z.enum(['approve', 'schedule']),
          ids: z.array(z.string().uuid()).min(1).max(200),
          reviewer: z.string().default('reviewer'),
          secondsEach: z.number().int().min(0).max(600).default(0),
          channelId: z.string().uuid().optional(),
        }),
      },
    },
    async (request) => {
      const { action, ids, reviewer, secondsEach, channelId } = request.body;
      const results = [];
      for (const id of ids) {
        try {
          if (action === 'approve') await approve(deps, id, { reviewer, seconds: secondsEach });
          else await schedule(deps, id, { channelId, actor: reviewer });
          results.push({ id, ok: true as const });
        } catch (error) {
          results.push({ id, ok: false as const, error: (error as Error).message });
        }
      }
      return { ok: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length, results };
    },
  );
}

/** List view: drop the heavy columns. */
function summarise(item: typeof schema.contentItems.$inferSelect) {
  const { script, compliance, qc, outputs, ...rest } = item;
  return {
    ...rest,
    hook: script?.hook ?? null,
    angle: script?.angle ?? null,
    thumbnailKey: outputs.thumbnailKey ?? null,
    videoKey: outputs.videoKey ?? null,
    qcPassed: qc?.passed ?? null,
    compliancePassed: compliance?.passed ?? null,
    actions: userActions(item.state),
  };
}
