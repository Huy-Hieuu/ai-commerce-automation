# 002. Postgres as the system of record, Drizzle for schema and queries

- Status: accepted
- Date: 2026-12-04

## Context

Item state, the audit log, the cost ledger, reviews, publications, and metrics must be consistent with each other.
A state change, its audit event, and its cost entries must commit together or not at all.
Analytics needs joins and aggregates across all of them.

## Decision

Postgres holds all durable business state.
Queues hold only work to do, never the truth about an item.
Drizzle ORM defines the schema in TypeScript, generates SQL migrations, and gives typed queries without hiding SQL.
Flexible per-item documents (script, compliance report, QC report, outputs) are `jsonb` columns on `content_items`.

## Alternatives considered

- Prisma: good developer experience, but a heavier runtime and less direct control over SQL such as compare-and-set updates.
- A document database: flexible, but weak at the transactional and analytical joins we need.

## Consequences

- If Redis is lost, the reconciler rebuilds queue contents from Postgres.
- At factory scale, append-only tables (`audit_events`, `cost_entries`, `metric_snapshots`) are partitioned by month and analytics moves to a warehouse.
