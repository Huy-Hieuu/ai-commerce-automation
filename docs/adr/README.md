# Architecture decision records

Each record captures one decision, the context that forced it, and what it costs.
New records copy [template.md](template.md) and take the next number.
A record is never edited after it is accepted, except to mark it superseded.

| # | Decision | Status |
| --- | --- | --- |
| [001](001-typescript-monorepo.md) | TypeScript monorepo with pnpm workspaces | Accepted |
| [002](002-postgres-system-of-record.md) | Postgres as the system of record, Drizzle for schema and queries | Accepted |
| [003](003-bullmq-stage-queues.md) | BullMQ on Redis, one queue per pipeline stage | Accepted |
| [004](004-single-owner-state-machine.md) | One pure state machine owns item lifecycle; compare-and-set persistence | Accepted |
| [005](005-ffmpeg-svg-renderer.md) | SVG frames + FFmpeg as the default renderer, Remotion optional | Superseded by 014 |
| [006](006-capability-model-providers.md) | Model providers split by capability, with a fake driver | Accepted |
| [007](007-sandboxed-channel-adapters.md) | Channel adapters; social channels are sandboxed until authorised | Accepted |
| [008](008-api-first-n8n-optional.md) | API first; n8n is an optional client | Accepted |
| [009](009-human-review-policy.md) | 100% human review, then risk-sampled review at factory scale | Accepted |
| [010](010-cost-ledger.md) | Every stage writes to a cost ledger | Accepted |
| [011](011-fastify-openapi.md) | Fastify with zod schemas and generated OpenAPI | Accepted |
| [012](012-vite-react-console.md) | Vite + React single-page console | Accepted |
| [013](013-biome-vitest.md) | Biome for lint and format, Vitest for tests | Accepted |
| [014](014-hyperframes-local-renderer.md) | Local HyperFrames compositions, with explicit SVG fallback | Accepted |
