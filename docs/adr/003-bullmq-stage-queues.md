# 003. BullMQ on Redis, one queue per pipeline stage

- Status: accepted
- Date: 2026-12-04

## Context

Stages have very different profiles.
Script generation waits on a network provider; rendering burns CPU for a minute.
We need retries with backoff, delayed jobs for scheduled publishing, visibility into queue depth, and independent scaling per stage.

## Decision

BullMQ on Redis, with one queue per stage (`script`, `source`, `compliance`, `render`, `caption`, `qc`) plus `publish`, `metrics`, and `webhook`.
Retry count, backoff, timeout, and default concurrency per queue come from `STAGE_POLICIES` in `packages/core`.
A worker process serves the queues listed in `WORKER_QUEUES`, so one process can serve everything on a laptop and separate deployments can serve CPU-bound and IO-bound stages in production.
Job ids are `itemId:stage:run`, which makes enqueueing idempotent.

## Alternatives considered

- Postgres-backed queue (pg-boss, graphile-worker): one less service, but weaker tooling for rate limits and concurrency per queue, and it puts queue churn on the system of record.
- Temporal: excellent durable workflows, but a large operational footprint for a linear pipeline.
- Cloud queues (SQS, Pub/Sub): fine in production, but no local parity without emulators.

## Consequences

- Redis needs persistence (AOF) and memory monitoring.
- At factory scale, queues are partitioned by brand and channel (queue name prefix), which BullMQ supports without code changes beyond naming.
- BullMQ has no per-job timeout, so the stage runner enforces one with an `AbortSignal`.
