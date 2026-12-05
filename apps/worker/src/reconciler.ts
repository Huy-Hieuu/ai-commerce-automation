import { isPipelineStage, PIPELINE_STAGES, STAGE_POLICIES } from '@aca/core';
import { schema } from '@aca/db';
import { and, eq, inArray, lt } from 'drizzle-orm';
import type { Deps } from './context.ts';

/** Grace period on top of a stage timeout before an item counts as stuck. */
const GRACE_MS = 60_000;

/**
 * Re-enqueues work that a lost enqueue (crash between commit and enqueue, Redis loss) left
 * stranded. Job ids make re-adding a job that still exists a no-op.
 */
export async function reconcile(deps: Deps): Promise<number> {
  const shortest = Math.min(...PIPELINE_STAGES.map((stage) => STAGE_POLICIES[stage].timeoutMs));
  const stuck = await deps.db
    .select({
      id: schema.contentItems.id,
      state: schema.contentItems.state,
      run: schema.contentItems.run,
      updatedAt: schema.contentItems.updatedAt,
    })
    .from(schema.contentItems)
    .where(
      and(
        inArray(schema.contentItems.state, [...PIPELINE_STAGES]),
        lt(schema.contentItems.updatedAt, new Date(Date.now() - shortest - GRACE_MS)),
      ),
    )
    .limit(500);

  let requeued = 0;
  for (const item of stuck) {
    if (!isPipelineStage(item.state)) continue;
    if (Date.now() - item.updatedAt.getTime() < STAGE_POLICIES[item.state].timeoutMs + GRACE_MS) continue;
    await deps.queues.enqueueStage(item.state, { itemId: item.id, run: item.run });
    requeued++;
  }

  const duePublications = await deps.db
    .select({ id: schema.publications.id })
    .from(schema.publications)
    .where(
      and(
        eq(schema.publications.status, 'scheduled'),
        lt(schema.publications.scheduledAt, new Date(Date.now() - GRACE_MS)),
      ),
    )
    .limit(500);
  for (const publication of duePublications)
    await deps.queues.enqueuePublish({ publicationId: publication.id });

  if (requeued || duePublications.length) {
    deps.log.info({ requeued, publications: duePublications.length }, 'reconciler re-enqueued work');
  }
  return requeued + duePublications.length;
}
