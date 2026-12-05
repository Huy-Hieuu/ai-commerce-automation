import { schema } from '@aca/db';
import { desc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { App } from '../app-type.ts';
import { CreateBatchSchema, createBatch } from '../commands/create-batch.ts';
import { saveProducts } from '../commands/save-products.ts';
import type { ApiDeps } from '../deps.ts';
import { notFound } from '../http-errors.ts';
import { ProductInputSchema } from '../ingest/product-input.ts';

const progress = sql<Record<string, number>>`(
  select coalesce(jsonb_object_agg(state, n), '{}'::jsonb) from (
    select state, count(*)::int as n from content_items i where i.batch_id = batches.id group by state
  ) s)`;

export function registerBatchRoutes(app: App, deps: ApiDeps) {
  app.post(
    '/batches',
    {
      schema: {
        tags: ['batches'],
        summary: 'Create a batch: products x variants, templates rotate',
        body: CreateBatchSchema,
      },
    },
    async (request, reply) => reply.code(201).send(await createBatch(deps, request.body)),
  );

  app.post(
    '/batches/from-product',
    {
      schema: {
        tags: ['batches', 'automation'],
        summary:
          'Upsert one product and start a batch for it in one call (used by the n8n "new product" workflow)',
        body: z.object({
          product: ProductInputSchema,
          channelId: z.string().uuid(),
          variants: z.number().int().min(1).max(10).default(4),
          requestedBy: z.string().default('automation'),
        }),
      },
    },
    async (request, reply) => {
      const [product] = await saveProducts(deps, [request.body.product], 'api');
      const result = await createBatch(deps, {
        name: `New product: ${product!.title}`,
        productIds: [product!.id],
        variantsPerProduct: request.body.variants,
        templateIds: ['spotlight', 'three-reasons', 'ugc-captions'],
        channelId: request.body.channelId,
        requestedBy: request.body.requestedBy,
      });
      return reply.code(201).send({ product, ...result });
    },
  );

  app.get(
    '/batches',
    {
      schema: {
        tags: ['batches'],
        querystring: z.object({ limit: z.coerce.number().int().min(1).max(200).default(30) }),
      },
    },
    (request) =>
      deps.db
        .select({ batch: schema.batches, progress })
        .from(schema.batches)
        .orderBy(desc(schema.batches.createdAt))
        .limit(request.query.limit)
        .then((rows) => rows.map(({ batch, progress }) => ({ ...batch, progress }))),
  );

  app.get(
    '/batches/:id',
    { schema: { tags: ['batches'], params: z.object({ id: z.string().uuid() }) } },
    async (request) => {
      const [row] = await deps.db
        .select({ batch: schema.batches, progress })
        .from(schema.batches)
        .where(eq(schema.batches.id, request.params.id));
      if (!row) throw notFound('Batch');
      return { ...row.batch, progress: row.progress };
    },
  );
}
