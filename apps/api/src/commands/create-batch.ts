import { isTemplateId, TEMPLATE_IDS, unitCost } from '@aca/core';
import { recordAudit, schema } from '@aca/db';
import { gte, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { ApiDeps } from '../deps.ts';
import { HttpError, notFound, unprocessable } from '../http-errors.ts';

export const CreateBatchSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  productIds: z.array(z.string().uuid()).min(1).max(50),
  variantsPerProduct: z.number().int().min(1).max(10).default(4),
  templateIds: z.array(z.string()).min(1).max(3).default(TEMPLATE_IDS),
  channelId: z.string().uuid(),
  campaignId: z.string().uuid().nullable().optional(),
  requestedBy: z.string().min(1).max(80).default('api'),
});
export type CreateBatchInput = z.infer<typeof CreateBatchSchema>;

/**
 * Creates one content item per product x variant (templates rotate across variants) and queues
 * every item's script stage. Refuses work that would push today's spend past the budget.
 */
export async function createBatch(deps: ApiDeps, input: CreateBatchInput) {
  const unknownTemplate = input.templateIds.find((id) => !isTemplateId(id));
  if (unknownTemplate) throw unprocessable(`Unknown template "${unknownTemplate}"`);

  const productIds = [...new Set(input.productIds)];
  const products = await deps.db
    .select({ id: schema.products.id, title: schema.products.title })
    .from(schema.products)
    .where(inArray(schema.products.id, productIds));
  if (products.length !== productIds.length) throw notFound('One or more products');
  const [channel] = await deps.db.query.channels.findMany({
    where: (channels, { eq }) => eq(channels.id, input.channelId),
    limit: 1,
  });
  if (!channel) throw notFound('Channel');

  const itemCount = productIds.length * input.variantsPerProduct;
  await checkBudget(deps, itemCount);

  const { batch, items } = await deps.db.transaction(async (tx) => {
    const [batch] = await tx
      .insert(schema.batches)
      .values({
        name: input.name ?? defaultBatchName(products.length, input.variantsPerProduct),
        campaignId: input.campaignId ?? null,
        channelId: channel.id,
        productIds,
        templateIds: input.templateIds,
        variantsPerProduct: input.variantsPerProduct,
        requestedBy: input.requestedBy,
      })
      .returning();
    const values = productIds.flatMap((productId) =>
      Array.from({ length: input.variantsPerProduct }, (_, variant) => ({
        batchId: batch!.id,
        productId,
        channelId: channel.id,
        templateId: input.templateIds[variant % input.templateIds.length]!,
        variant,
        state: 'script' as const,
      })),
    );
    const items = await tx
      .insert(schema.contentItems)
      .values(values)
      .returning({ id: schema.contentItems.id, run: schema.contentItems.run });
    await recordAudit(tx, {
      entity: 'batch',
      entityId: batch!.id,
      action: 'created',
      actor: input.requestedBy,
      data: { items: items.length, channel: channel.kind },
    });
    return { batch: batch!, items };
  });

  for (const item of items) await deps.queues.enqueueStage('script', { itemId: item.id, run: item.run });
  return { batch, itemCount: items.length };
}

async function checkBudget(deps: ApiDeps, itemCount: number): Promise<void> {
  const budget = deps.config.dailyBudgetUsd;
  if (!budget) return;
  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);
  const [row] = await deps.db
    .select({ spent: sql<number>`coalesce(sum(${schema.costEntries.amountUsd}), 0)`.mapWith(Number) })
    .from(schema.costEntries)
    .where(gte(schema.costEntries.createdAt, startOfDay));
  const estimate = unitCost().generationUsd * itemCount;
  const spent = row?.spent ?? 0;
  if (spent + estimate > budget) {
    throw new HttpError(
      429,
      `Daily budget of $${budget.toFixed(2)} would be exceeded: spent $${spent.toFixed(2)}, this batch is estimated at $${estimate.toFixed(2)}`,
    );
  }
}

const plural = (n: number, word: string) => `${n} ${n === 1 ? word : `${word}s`}`;

export const defaultBatchName = (products: number, variants: number) =>
  `${plural(products, 'product')} x ${plural(variants, 'variant')}`;
