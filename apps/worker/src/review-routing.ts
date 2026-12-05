import { isInPipeline, PIPELINE_STAGES } from '@aca/core';
import { applyTransition, type ContentItem, schema } from '@aca/db';
import { and, eq, inArray, sql } from 'drizzle-orm';
import type { Deps } from './context.ts';
import { emit } from './webhooks.ts';

/** What happens after a successful stage: queue the next one, or hand the item to review. */
export async function afterAdvance(deps: Deps, item: ContentItem): Promise<void> {
  if (isInPipeline(item.state)) {
    await deps.queues.enqueueStage(item.state, { itemId: item.id, run: item.run });
    return;
  }
  if (item.state !== 'review') return;

  if (item.reviewRoute === 'auto_approve') {
    const approved = await deps.db.transaction(async (tx) => {
      const row = await applyTransition(tx, {
        itemId: item.id,
        from: 'review',
        run: item.run,
        event: { type: 'approve' },
        actor: `policy:${deps.reviewPolicy.mode}`,
        audit: { policy: deps.reviewPolicy, risk: item.risk },
      });
      if (row) {
        await tx
          .insert(schema.reviews)
          .values({ itemId: item.id, decision: 'auto_approve', reviewer: 'policy' });
      }
      return row;
    });
    if (approved) await emit(deps, 'item.approved', { itemId: item.id, by: 'policy', risk: item.risk });
  } else {
    await emit(deps, 'item.ready_for_review', { itemId: item.id, batchId: item.batchId, risk: item.risk });
  }
  await maybeCompleteBatch(deps, item.batchId);
}

async function maybeCompleteBatch(deps: Deps, batchId: string): Promise<void> {
  const [row] = await deps.db
    .select({
      remaining:
        sql<number>`count(*) filter (where ${inArray(schema.contentItems.state, [...PIPELINE_STAGES])})`.mapWith(
          Number,
        ),
      total: sql<number>`count(*)`.mapWith(Number),
      ready: sql<number>`count(*) filter (where ${eq(schema.contentItems.state, 'review')})`.mapWith(Number),
    })
    .from(schema.contentItems)
    .where(and(eq(schema.contentItems.batchId, batchId)));
  if (row && row.remaining === 0) await emit(deps, 'batch.completed', { batchId, ...row });
}
