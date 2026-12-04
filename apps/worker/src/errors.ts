import type { ContentItem } from '@aca/db';

/**
 * A failure retrying cannot fix: a compliance block, a QC fail on deterministic output,
 * invalid input. The item fails immediately and waits for a human.
 */
export class PermanentError extends Error {
  constructor(
    message: string,
    /** Columns to save even though the stage failed (for example the failing report). */
    readonly patch: Partial<ContentItem> = {},
  ) {
    super(message);
    this.name = 'PermanentError';
  }
}

export class StageTimeoutError extends Error {
  constructor(stage: string, ms: number) {
    super(`${stage} timed out after ${ms}ms`);
    this.name = 'StageTimeoutError';
  }
}
