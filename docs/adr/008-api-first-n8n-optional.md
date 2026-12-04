# 008. API first; n8n is an optional client

- Status: accepted
- Date: 2026-12-04

## Context

Operations teams like n8n for glue work: notifications, reports, triggers from other tools.
If the pipeline itself lives in n8n, retries, idempotency, and state become hard to test and version.

## Decision

The pipeline runs in our workers.
Everything n8n does goes through the public REST API (documented with OpenAPI) or receives our outbound webhooks.
The repo ships exported n8n workflows for three jobs: new product to batch, review notification, and daily report.

## Alternatives considered

- Pipeline as n8n workflows: fast to prototype, weak at durable state, tests, and code review.

## Consequences

- n8n can be replaced by Zapier, Make, cron, or a script with no pipeline change.
- Webhook delivery has its own queue with retries, so a down n8n never blocks production.
