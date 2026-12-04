# 004. One pure state machine owns item lifecycle

- Status: accepted
- Date: 2026-12-04

## Context

Items are touched by workers, reviewers, the reconciler, n8n, and the console.
If each of them decides on its own which state comes next, illegal transitions and races follow.

## Decision

`packages/core/src/state-machine.ts` is a pure function `transition(state, event) -> state` with a test for every edge.
Every writer calls it, then persists the result with a compare-and-set update (`WHERE state = $expected AND run = $run`).
If the update matches no row, another writer won and the caller treats its work as a no-op.
Retries and edits bump `run`, which invalidates any job still queued for the previous run.

## Alternatives considered

- XState: more expressive, but the lifecycle is a small table and a plain function is easier to read and test.
- Database triggers enforcing transitions: robust, but hides business rules in SQL and duplicates them for the console.

## Consequences

- The console asks the same module which actions are valid (`userActions`), so buttons never offer an illegal move.
- Adding a state is a change in one file plus its tests.
