import { type ItemEvent, type ItemState, transition } from '@aca/core';
import { and, eq, sql } from 'drizzle-orm';
import type { Executor } from './client.ts';
import { auditEvents, type ContentItem, contentItems } from './schema.ts';

export interface TransitionInput {
  itemId: string;
  /** State the caller believes the item is in. */
  from: ItemState;
  /** Run the caller is working on. */
  run: number;
  event: ItemEvent;
  actor: string;
  /** Columns to update together with the state. */
  patch?: Partial<typeof contentItems.$inferInsert>;
  /** Start a new pipeline run: invalidates jobs queued for the old one. */
  bumpRun?: boolean;
  audit?: Record<string, unknown>;
}

/**
 * Compare-and-set state change plus its audit event. Returns null when another
 * writer already moved the item (the caller's work is then a no-op).
 * Call inside a transaction when other writes must commit with it.
 */
export async function applyTransition(ex: Executor, input: TransitionInput): Promise<ContentItem | null> {
  const to = transition(input.from, input.event);
  const [row] = await ex
    .update(contentItems)
    .set({
      ...input.patch,
      state: to,
      ...(input.bumpRun ? { run: sql`${contentItems.run} + 1` } : {}),
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(contentItems.id, input.itemId),
        eq(contentItems.state, input.from),
        eq(contentItems.run, input.run),
      ),
    )
    .returning();
  if (!row) return null;
  await ex.insert(auditEvents).values({
    entity: 'content_item',
    entityId: input.itemId,
    action: input.event.type,
    fromState: input.from,
    toState: to,
    actor: input.actor,
    data: input.audit ?? null,
  });
  return row;
}

export async function recordAudit(
  ex: Executor,
  event: { entity: string; entityId: string; action: string; actor: string; data?: Record<string, unknown> },
): Promise<void> {
  await ex.insert(auditEvents).values({ ...event, data: event.data ?? null });
}
