import { type FailureStage, isPipelineStage, ScriptSchema } from '@aca/core';
import { applyTransition, type ContentItem, recordCosts, schema } from '@aca/db';
import { and, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { type ApiDeps, emitWebhook } from '../deps.ts';
import { conflict, notFound, unprocessable } from '../http-errors.ts';

export const ReviewSchema = z.object({
  reviewer: z.string().min(1).max(80).default('reviewer'),
  /** Time the reviewer spent on the asset, measured by the console. Priced into the cost ledger. */
  seconds: z.number().int().min(0).max(3_600).default(0),
  reason: z.string().max(500).optional(),
});

export const EditSchema = ReviewSchema.extend({ script: ScriptSchema });

export const ScheduleSchema = z.object({
  channelId: z.string().uuid().optional(),
  /** ISO time; defaults to now. */
  at: z.string().datetime().optional(),
  actor: z.string().min(1).max(80).default('operator'),
});

async function load(deps: ApiDeps, id: string): Promise<ContentItem> {
  const [item] = await deps.db.select().from(schema.contentItems).where(eq(schema.contentItems.id, id));
  if (!item) throw notFound('Item');
  return item;
}

function stale(item: ContentItem): never {
  throw conflict(`Item changed while you were acting on it (now ${item.state}); reload and try again`);
}

export async function approve(deps: ApiDeps, id: string, input: z.infer<typeof ReviewSchema>) {
  return decide(deps, id, input, 'approve');
}

export async function reject(deps: ApiDeps, id: string, input: z.infer<typeof ReviewSchema>) {
  if (!input.reason) throw unprocessable('A rejection needs a reason');
  return decide(deps, id, input, 'reject');
}

async function decide(
  deps: ApiDeps,
  id: string,
  input: z.infer<typeof ReviewSchema>,
  decision: 'approve' | 'reject',
) {
  const item = await load(deps, id);
  const updated = await deps.db.transaction(async (tx) => {
    const row = await applyTransition(tx, {
      itemId: id,
      from: item.state,
      run: item.run,
      event: { type: decision },
      actor: `reviewer:${input.reviewer}`,
      audit: { reason: input.reason, seconds: input.seconds },
    });
    if (!row) return null;
    await tx.insert(schema.reviews).values({
      itemId: id,
      decision,
      reviewer: input.reviewer,
      reason: input.reason,
      seconds: input.seconds,
    });
    await recordCosts(tx, id, 'review', [
      { usage: { kind: 'review', seconds: input.seconds }, estimated: false },
    ]);
    return row;
  });
  if (!updated) stale(item);
  if (decision === 'approve') await emitWebhook(deps, 'item.approved', { itemId: id, by: input.reviewer });
  return updated;
}

/** Saves an edited script and sends the item back through compliance, render, captions and QC. */
export async function edit(deps: ApiDeps, id: string, input: z.infer<typeof EditSchema>) {
  const item = await load(deps, id);
  const updated = await deps.db.transaction(async (tx) => {
    const row = await applyTransition(tx, {
      itemId: id,
      from: item.state,
      run: item.run,
      event: { type: 'edit' },
      actor: `reviewer:${input.reviewer}`,
      bumpRun: true,
      patch: {
        script: input.script,
        scriptEdited: true,
        compliance: null,
        qc: null,
        failure: null,
        reviewRoute: null,
      },
      audit: { reason: input.reason },
    });
    if (!row) return null;
    await tx.insert(schema.reviews).values({
      itemId: id,
      decision: 'edit',
      reviewer: input.reviewer,
      reason: input.reason,
      seconds: input.seconds,
    });
    await recordCosts(tx, id, 'review', [
      { usage: { kind: 'review', seconds: input.seconds }, estimated: false },
    ]);
    return row;
  });
  if (!updated) stale(item);
  await deps.queues.enqueueStage('compliance', { itemId: id, run: updated.run });
  return updated;
}

/** Re-runs a failed item from the stage where it stopped. */
export async function retry(deps: ApiDeps, id: string, actor = 'operator') {
  const item = await load(deps, id);
  const from: FailureStage | undefined = item.failure?.stage;
  if (item.state !== 'failed' || !from)
    throw conflict(`Only failed items can be retried (item is ${item.state})`);
  const updated = await deps.db.transaction(async (tx) => {
    const row = await applyTransition(tx, {
      itemId: id,
      from: 'failed',
      run: item.run,
      event: { type: 'retry', from },
      actor,
      bumpRun: true,
      patch: { failure: null },
    });
    if (!row) return null;
    await tx
      .update(schema.deadLetters)
      .set({ resolvedAt: new Date() })
      .where(and(eq(schema.deadLetters.itemId, id), isNull(schema.deadLetters.resolvedAt)));
    if (from === 'publish') {
      await tx
        .update(schema.publications)
        .set({ status: 'scheduled', error: null, scheduledAt: new Date() })
        .where(and(eq(schema.publications.itemId, id), eq(schema.publications.status, 'failed')));
    }
    return row;
  });
  if (!updated) stale(item);
  if (isPipelineStage(from)) {
    await deps.queues.enqueueStage(from, { itemId: id, run: updated.run });
  } else {
    const publications = await deps.db
      .select()
      .from(schema.publications)
      .where(and(eq(schema.publications.itemId, id), eq(schema.publications.status, 'scheduled')));
    for (const publication of publications)
      await deps.queues.enqueuePublish({ publicationId: publication.id });
  }
  return updated;
}

/** Schedules an approved item on a channel; the publish job runs at `at`. */
export async function schedule(deps: ApiDeps, id: string, input: z.infer<typeof ScheduleSchema>) {
  const item = await load(deps, id);
  const scheduledAt = input.at ? new Date(input.at) : new Date();
  const channelId = input.channelId ?? item.channelId;
  const result = await deps.db.transaction(async (tx) => {
    const row = await applyTransition(tx, {
      itemId: id,
      from: item.state,
      run: item.run,
      event: { type: 'schedule' },
      actor: input.actor,
      audit: { channelId, scheduledAt: scheduledAt.toISOString() },
    });
    if (!row) return null;
    const [publication] = await tx
      .insert(schema.publications)
      .values({ itemId: id, channelId, status: 'scheduled', scheduledAt })
      .returning();
    return { item: row, publication: publication! };
  });
  if (!result) stale(item);
  await deps.queues.enqueuePublish(
    { publicationId: result.publication.id },
    Math.max(0, scheduledAt.getTime() - Date.now()),
  );
  return result;
}
