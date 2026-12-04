import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { type PipelineStage, STAGE_POLICIES } from '@aca/core';
import { applyTransition, type ContentItem, type CostRecord, recordCosts, schema } from '@aca/db';
import { ProviderError } from '@aca/providers';
import type { StageJob } from '@aca/queue';
import { type Job, UnrecoverableError } from 'bullmq';
import { eq } from 'drizzle-orm';
import type { Deps } from './context.ts';
import { PermanentError, StageTimeoutError } from './errors.ts';
import { afterAdvance } from './review-routing.ts';
import { emit } from './webhooks.ts';

export interface StageContext {
  item: ContentItem;
  deps: Deps;
  signal: AbortSignal;
  /** Scratch directory for this attempt, removed afterwards. */
  workDir: string;
}

export interface StageOutcome {
  patch: Partial<ContentItem>;
  costs: CostRecord[];
  audit?: Record<string, unknown>;
}

export type StageHandler = (ctx: StageContext) => Promise<StageOutcome>;

/**
 * Wraps a stage handler with the job contract (ARCHITECTURE.md 3.2): stale-job check,
 * per-attempt timeout, compare-and-set transition with audit and cost ledger in one
 * transaction, retry classification, dead-lettering, and enqueueing the next stage.
 */
export function stageProcessor(stage: PipelineStage, handler: StageHandler, deps: Deps) {
  const policy = STAGE_POLICIES[stage];

  return async (job: Job<StageJob>): Promise<string> => {
    const { itemId, run } = job.data;
    const [item] = await deps.db.select().from(schema.contentItems).where(eq(schema.contentItems.id, itemId));
    if (!item || item.state !== stage || item.run !== run) return 'stale';

    const startedAt = new Date();
    const attempt = job.attemptsMade + 1;
    const workDir = await mkdtemp(join(tmpdir(), `aca-${stage}-`));
    const controller = new AbortController();
    const timer = setTimeout(
      () => controller.abort(new StageTimeoutError(stage, policy.timeoutMs)),
      policy.timeoutMs,
    );

    try {
      const outcome = await Promise.race([
        handler({ item, deps, signal: controller.signal, workDir }),
        new Promise<never>((_, reject) =>
          controller.signal.addEventListener('abort', () => reject(controller.signal.reason), { once: true }),
        ),
      ]);
      const advanced = await deps.db.transaction(async (tx) => {
        const row = await applyTransition(tx, {
          itemId,
          from: stage,
          run,
          event: { type: 'stage_succeeded' },
          actor: `worker:${stage}`,
          patch: { ...outcome.patch, failure: null },
          audit: { attempt, ...outcome.audit },
        });
        if (!row) return null;
        await recordCosts(tx, itemId, stage, outcome.costs);
        await tx
          .insert(schema.stageRuns)
          .values(stageRun(itemId, stage, run, attempt, startedAt, 'succeeded'));
        return row;
      });
      if (!advanced) return 'superseded';
      await afterAdvance(deps, advanced);
      return 'ok';
    } catch (error) {
      const permanent =
        error instanceof PermanentError || (error instanceof ProviderError && !error.retryable);
      const final = permanent || attempt >= (job.opts.attempts ?? 1);
      const message = error instanceof Error ? error.message : String(error);
      await deps.db
        .insert(schema.stageRuns)
        .values(stageRun(itemId, stage, run, attempt, startedAt, 'failed', message));
      if (final) await failItem(deps, item, stage, message, permanent, error, job);
      deps.log.warn({ itemId, stage, attempt, final, err: message }, 'stage attempt failed');
      throw permanent ? new UnrecoverableError(message) : error;
    } finally {
      clearTimeout(timer);
      await rm(workDir, { recursive: true, force: true });
    }
  };
}

async function failItem(
  deps: Deps,
  item: ContentItem,
  stage: PipelineStage,
  message: string,
  permanent: boolean,
  error: unknown,
  job: Job<StageJob>,
) {
  const failed = await deps.db.transaction(async (tx) => {
    const row = await applyTransition(tx, {
      itemId: item.id,
      from: stage,
      run: item.run,
      event: { type: 'stage_failed' },
      actor: `worker:${stage}`,
      patch: {
        ...(error instanceof PermanentError ? error.patch : {}),
        failure: { stage, message, permanent, at: new Date().toISOString() },
      },
      audit: { error: message, permanent },
    });
    if (!row) return null;
    await tx.insert(schema.deadLetters).values({
      queue: stage,
      itemId: item.id,
      jobId: String(job.id),
      error: message,
      payload: { ...job.data },
      attempts: job.attemptsMade + 1,
    });
    return row;
  });
  if (failed) await emit(deps, 'item.failed', { itemId: item.id, stage, error: message, permanent });
}

function stageRun(
  itemId: string,
  stage: string,
  run: number,
  attempt: number,
  startedAt: Date,
  status: 'succeeded' | 'failed',
  error?: string,
) {
  return {
    itemId,
    stage,
    run,
    attempt,
    status,
    startedAt,
    durationMs: Date.now() - startedAt.getTime(),
    error: error?.slice(0, 4_000) ?? null,
  };
}
