# Plan

This document is the delivery plan for the AI commerce content engine.
It lists the phases, what each phase proves, and what can be demoed when it lands.

## Goal

Turn product data into original, licensed, reviewed short-form videos, publish them through channel adapters, and measure what each approved asset costs and earns.
The system is generic: many brands, many channels, many templates.
A TikTok Shop affiliate flow is one configuration of it, not the shape of it.

## Principles

- Every stage is an idempotent job on a durable queue, so a crash or a retry never produces duplicates.
- One owner for item lifecycle rules: the state machine in `packages/core`.
- Humans approve before anything is published; automation only decides what a human looks at first.
- Only original, generated, or licensed media is used, and every file carries its licence.
- Every stage writes cost entries, so cost per approved asset is measured, not guessed.
- The system runs end to end on a laptop with no paid API keys (fake model provider, mock channels).
- n8n and other automation tools call the public REST API; they are optional, never load-bearing.

## Phases

### Phase 1 - Foundation (PR 1)

Scope:

- Plan, architecture, operations, cost model, and architecture decision records in `docs/`.
- pnpm monorepo skeleton, TypeScript config, Biome lint and format, Vitest, GitHub Actions CI.
- `packages/core`: pipeline stages and policies, item state machine, cost model, capacity model, compliance rules, QC rules, caption timing, review policy, risk score.

Demoable:

- `pnpm test` proves the state machine, cost model, capacity planner, claim scanner, and QC rules.
- The docs answer "how do we validate 100/day and what changes at 1,000/day and 10,000/day".

### Phase 2 - Pipeline (PR 2)

Scope:

- `packages/db`: Postgres schema (Drizzle), migrations, repositories.
- `packages/queue`: queue names, job ids, retry and backoff policy per stage.
- `packages/providers`: `ModelProvider` per capability (llm, vision, tts, image) with `fake`, `openai`, and `openai_compatible` drivers.
- `packages/render`: three FFmpeg templates, SVG frame composer, caption overlays, media probing for QC.
- `packages/storage`: S3-compatible object storage (SeaweedFS locally).
- `packages/channels`: `file_export` (real, writes files) and sandbox adapters for TikTok Shop and Instagram Reels (never post).
- `apps/worker`: stage runner with timeouts, retries, dead-letter, audit log, cost ledger, reconciler.
- `apps/api`: Fastify REST API with OpenAPI docs at `/docs`.
- Seed: demo brands, products, generated product imagery, generated music beds, all with licence records.
- `docker compose up` runs postgres, redis, SeaweedFS (S3), api, worker.
- End-to-end test: 5 products to 20 review-ready videos, approve, publish to file export, ingest metrics.

Demoable:

- `curl` a batch and watch 20 MP4 files appear in review with QC and compliance reports.

### Phase 3 - Console (PR 3)

Scope:

- `apps/web`: the operator console.
- Pipeline board (live Kanban by stage), product catalog with import, batch creator, review queue with player and approve, reject, edit, asset library with licences, publishing view.
- Light and dark themes.

Demoable:

- The full flow in the browser: one click creates "5 products to 20 videos", cards move across the board, a reviewer approves in the player, approved videos are scheduled.

### Phase 4 - Automation and insight (PR 4)

Scope:

- n8n in docker compose plus exported workflows in `n8n/`: new product to batch, approval notification, daily report.
- Outbound webhooks from the system (item ready for review, batch finished, daily summary).
- Analytics: cost per approved asset, failure rate per stage, throughput per day, conversion, revenue, settled commission, profit per asset, product, and campaign.
- Capacity simulator: slide from 100 to 10,000 approved per day and see workers, render nodes, reviewers, review policy, and cost.
- README with screenshots and a demo script.

Demoable:

- n8n triggers a batch from a webhook, the analytics page shows profitability, and the simulator explains the scaling plan.

## Out of scope (on purpose)

- Real posting to any social platform.
  Adapters are sandboxed until an authorised account and API access exist.
- Paid model APIs in tests or demo mode.
  Drivers exist and are configured by environment variables.
- Multi-tenant auth and billing.
  A single API key protects mutating endpoints; SSO is a later concern.
