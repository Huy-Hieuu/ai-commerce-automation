import { describe, expect, it } from 'vitest';
import { PIPELINE_STAGES } from './stages.ts';
import {
  canTransition,
  InvalidTransitionError,
  ITEM_STATES,
  type ItemState,
  transition,
  userActions,
} from './state-machine.ts';

describe('state machine', () => {
  it('walks the happy path from script to published', () => {
    let state: ItemState = 'script';
    const visited: ItemState[] = [state];
    while (state !== 'review') {
      state = transition(state, { type: 'stage_succeeded' });
      visited.push(state);
    }
    state = transition(state, { type: 'approve' });
    state = transition(state, { type: 'schedule' });
    state = transition(state, { type: 'published' });
    expect(visited).toEqual([...PIPELINE_STAGES, 'review']);
    expect(state).toBe('published');
  });

  it('fails any pipeline stage and retries back into the same stage', () => {
    for (const stage of PIPELINE_STAGES) {
      expect(transition(stage, { type: 'stage_failed' })).toBe('failed');
      expect(transition('failed', { type: 'retry', from: stage })).toBe(stage);
    }
  });

  it('retries a failed publish back into scheduled', () => {
    expect(transition('scheduled', { type: 'publish_failed' })).toBe('failed');
    expect(transition('failed', { type: 'retry', from: 'publish' })).toBe('scheduled');
  });

  it('routes edits back through compliance', () => {
    for (const state of ['review', 'failed', 'rejected'] as const) {
      expect(transition(state, { type: 'edit' })).toBe('compliance');
    }
    expect(canTransition('approved', { type: 'edit' })).toBe(false);
  });

  it('rejects review decisions outside review', () => {
    expect(() => transition('render', { type: 'approve' })).toThrow(InvalidTransitionError);
    expect(() => transition('published', { type: 'reject' })).toThrow(/reject is not allowed from published/);
  });

  it('never lets terminal or human states advance as a stage', () => {
    for (const state of ['review', 'approved', 'scheduled', 'published', 'rejected', 'failed'] as const) {
      expect(canTransition(state, { type: 'stage_succeeded' })).toBe(false);
    }
  });

  it('only offers user actions that are valid transitions', () => {
    for (const state of ITEM_STATES) {
      for (const action of userActions(state)) {
        const event = action === 'retry' ? { type: action, from: 'render' as const } : { type: action };
        expect(canTransition(state, event as never), `${state} -> ${action}`).toBe(true);
      }
    }
  });
});
