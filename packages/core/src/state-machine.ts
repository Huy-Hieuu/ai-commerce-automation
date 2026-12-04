import { isPipelineStage, nextStage, PIPELINE_STAGES, type PipelineStage } from './stages.ts';

/**
 * The single owner of content item lifecycle rules. Every state change in the
 * system goes through `transition`; the database layer only persists the result
 * with a compare-and-set on the previous state.
 */
export const ITEM_STATES = [
  ...PIPELINE_STAGES,
  'review',
  'approved',
  'scheduled',
  'published',
  'rejected',
  'failed',
] as const;
export type ItemState = (typeof ITEM_STATES)[number];

/** Where a failed item stopped. `publish` is the only failure point outside the pipeline. */
export type FailureStage = PipelineStage | 'publish';

export type ItemEvent =
  | { type: 'stage_succeeded' }
  | { type: 'stage_failed' }
  | { type: 'approve' }
  | { type: 'reject' }
  | { type: 'edit' }
  | { type: 'retry'; from: FailureStage }
  | { type: 'schedule' }
  | { type: 'published' }
  | { type: 'publish_failed' };

export type ItemEventType = ItemEvent['type'];

export class InvalidTransitionError extends Error {
  constructor(
    readonly state: ItemState,
    readonly event: ItemEventType,
  ) {
    super(`Invalid transition: ${event} is not allowed from ${state}`);
    this.name = 'InvalidTransitionError';
  }
}

/** States in which a human (or the review policy) can act on the item. */
const EDITABLE_STATES: readonly ItemState[] = ['review', 'failed', 'rejected'];

export function transition(state: ItemState, event: ItemEvent): ItemState {
  const next = resolve(state, event);
  if (!next) throw new InvalidTransitionError(state, event.type);
  return next;
}

export function canTransition(state: ItemState, event: ItemEvent): boolean {
  return resolve(state, event) !== null;
}

/** Event types a user can trigger from a given state (drives buttons in the UI and API validation). */
export function userActions(state: ItemState): ItemEventType[] {
  const actions: ItemEventType[] = [];
  if (state === 'review') actions.push('approve', 'reject');
  if (EDITABLE_STATES.includes(state)) actions.push('edit');
  if (state === 'failed') actions.push('retry');
  if (state === 'approved') actions.push('schedule');
  return actions;
}

export function isTerminal(state: ItemState): boolean {
  return state === 'published' || state === 'rejected';
}

export function isInPipeline(state: ItemState): state is PipelineStage {
  return isPipelineStage(state);
}

function resolve(state: ItemState, event: ItemEvent): ItemState | null {
  switch (event.type) {
    case 'stage_succeeded':
      if (!isPipelineStage(state)) return null;
      return nextStage(state) ?? 'review';
    case 'stage_failed':
      return isPipelineStage(state) ? 'failed' : null;
    case 'approve':
    case 'reject':
      if (state !== 'review') return null;
      return event.type === 'approve' ? 'approved' : 'rejected';
    case 'edit':
      // An edit changes the script, so claims must be re-checked before anything is re-rendered.
      return EDITABLE_STATES.includes(state) ? 'compliance' : null;
    case 'retry':
      if (state !== 'failed') return null;
      return event.from === 'publish' ? 'scheduled' : event.from;
    case 'schedule':
      return state === 'approved' ? 'scheduled' : null;
    case 'published':
      return state === 'scheduled' ? 'published' : null;
    case 'publish_failed':
      return state === 'scheduled' ? 'failed' : null;
  }
}
