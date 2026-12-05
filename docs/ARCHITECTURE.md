# Architecture

This document describes the system as built, then how it grows from 100 to 10,000 approved assets per day.
Decisions and their trade-offs live in [docs/adr](adr/README.md).

## 1. Context

The engine sits between product data, media rights, people, and sales channels.

```mermaid
flowchart LR
  subgraph People
    OPS[Operator<br/>creates batches]
    REV[Reviewer<br/>approves assets]
    CRE[Creators and brands<br/>supply authorised media]
  end
  subgraph Sources
    CAT[Product feeds<br/>CSV, JSON, product URLs]
  end
  subgraph Engine[AI commerce content engine]
    API[REST API + console]
  end
  subgraph Providers
    LLM[Model providers<br/>LLM, vision, TTS, image]
  end
  subgraph Channels
    TT[TikTok Shop]
    IG[Instagram Reels]
    FS[File export / CMS]
  end
  N8N[n8n or any automation tool]
  AN[Channel analytics<br/>views, orders, commission]

  CAT --> API
  CRE --> API
  OPS --> API
  REV --> API
  N8N <--> API
  API <--> LLM
  API --> TT & IG & FS
  AN --> API
```

## 2. Containers

```mermaid
flowchart TB
  subgraph Clients
    WEB[apps/web<br/>Vite + React console]
    N8N[n8n<br/>optional workflows]
  end
  API[apps/api<br/>Fastify REST + OpenAPI]
  subgraph Workers[apps/worker - one process per stage group]
    W1[script / source / compliance]
    W2[render / caption / qc]
    W3[publish / metrics / webhook]
  end
  PG[(Postgres<br/>system of record)]
  RD[(Redis<br/>BullMQ queues)]
  S3[(S3-compatible store<br/>media and renders)]
  MP[Model providers]
  CH[Channel adapters]

  WEB -- HTTP --> API
  N8N -- HTTP --> API
  API -- read/write --> PG
  API -- enqueue --> RD
  API -- stream files --> S3
  RD --> W1 & W2 & W3
  W1 & W2 & W3 -- state + ledger --> PG
  W1 & W2 & W3 -- media --> S3
  W1 --> MP
  W3 --> CH
  W3 -- webhooks --> N8N
```

| Container | Responsibility | Scales by |
| --- | --- | --- |
| `apps/api` | Validation, commands (create batch, approve, retry), queries for the console, OpenAPI | Stateless replicas behind a load balancer |
| `apps/worker` | Runs stage jobs; `WORKER_QUEUES` selects which queues a process serves | Replicas per stage group, render on CPU nodes |
| `apps/web` | Operator console | Static files on a CDN |
| Postgres | Items, state, audit log, cost ledger, reviews, publications, metrics | Vertical first, then read replicas and partitioned history tables |
| Redis | Queues, retries, delayed jobs | Vertical, then a cluster with queues partitioned by brand |
| S3-compatible store (SeaweedFS locally) | Library media, drafts, final videos, captions, exports | Managed object storage + CDN |

### Packages

| Package | Owns |
| --- | --- |
| `packages/core` | Pure domain logic: stages, state machine, compliance, QC rules, captions, cost and capacity models, review policy. No IO. |
| `packages/db` | Drizzle schema, migrations, the compare-and-set state update, ledger writes. |
| `packages/queue` | Queue names, job ids, retry and backoff options per stage. |
| `packages/providers` | `ModelProvider` interfaces per capability and the `fake`, `openai`, `openai_compatible` drivers. |
| `packages/render` | Templates, SVG frame composition, FFmpeg command building, media probing. |
| `packages/storage` | Object storage client. |
| `packages/channels` | Channel adapter interface and adapters. |

## 3. Pipeline

Each content item is one video for one product, template, and channel.
It moves through six machine stages, then humans take over.

```mermaid
flowchart LR
  P[Products] --> B[Batch<br/>products x variants x templates]
  B --> S1[script<br/>LLM writes hook, beats, CTA, caption]
  S1 --> S2[source<br/>pick licensed media, rank with vision]
  S2 --> S3[compliance<br/>claims, numbers, licences, disclosure]
  S3 --> S4[render<br/>SVG frames + FFmpeg motion + audio]
  S4 --> S5[caption<br/>timed cues, burn-in, WebVTT]
  S5 --> S6[qc<br/>duration, resolution, loudness, captions, claims]
  S6 --> R{review policy}
  R -- human --> H[review queue]
  R -- auto, low risk, sampled --> A[approved]
  H -- approve --> A
  H -- edit --> S3
  H -- reject --> X[rejected]
  A --> PUB[scheduled publish<br/>channel adapter]
  PUB --> M[metrics ingestion<br/>views, orders, commission]
```

### 3.1 State machine

`packages/core/src/state-machine.ts` is the only place that decides which transition is legal.
The database applies a transition with `UPDATE ... WHERE id = $1 AND state = $expected AND run = $run`, so two workers can never both advance the same item.

```mermaid
stateDiagram-v2
  [*] --> script
  script --> source: stage_succeeded
  source --> compliance: stage_succeeded
  compliance --> render: stage_succeeded
  render --> caption: stage_succeeded
  caption --> qc: stage_succeeded
  qc --> review: stage_succeeded
  script --> failed: stage_failed
  source --> failed: stage_failed
  compliance --> failed: stage_failed
  render --> failed: stage_failed
  caption --> failed: stage_failed
  qc --> failed: stage_failed
  failed --> script: retry (back to the failed stage)
  review --> approved: approve
  review --> rejected: reject
  review --> compliance: edit
  failed --> compliance: edit
  rejected --> compliance: edit
  approved --> scheduled: schedule
  scheduled --> published: published
  scheduled --> failed: publish_failed
  published --> [*]
  rejected --> [*]
```

### 3.2 Job semantics

| Property | How |
| --- | --- |
| Durable | BullMQ on Redis with AOF persistence; Postgres is the source of truth for item state. |
| Idempotent | Job id is `itemId:stage:run`. A job first checks that the item is still in that stage and run; if not it exits as a no-op. Outputs are written to deterministic storage keys, so a re-run overwrites instead of duplicating. |
| Retries | Per-stage attempts with exponential backoff (`STAGE_POLICIES`). Errors marked permanent (bad input, compliance block) skip retries. |
| Timeouts | Each attempt runs under an `AbortSignal`; FFmpeg processes are killed on timeout. |
| Dead letter | After the last attempt the item moves to `failed`, a `dead_letters` row records the error and payload, and the console offers retry. |
| Audit | Every transition writes an `audit_events` row in the same transaction as the state change. |
| Cost | Every stage writes `cost_entries` (estimated or metered) in the same transaction. |
| Recovery | A reconciler re-enqueues items whose state has not moved for longer than the stage timeout plus backoff, covering the gap between a database commit and a lost enqueue. |

### 3.3 Model providers

`ModelProvider` is split by capability, because each capability is bought, rate-limited, and swapped independently.

| Capability | Used by | Drivers |
| --- | --- | --- |
| `llm` | script stage (structured JSON validated by `ScriptSchema`) | `fake`, `openai`, `openai_compatible` (vLLM, Ollama, LM Studio, any gateway) |
| `vision` | source stage (rank library images for a beat) | `fake`, `openai`, `openai_compatible` |
| `tts` | render stage (voice-over) | `fake` (silent track, text-on-screen style), `openai`, `openai_compatible` |
| `image` | source stage (generate a background when a product has too few images) | `fake` (procedural art), `openai`, `openai_compatible` |

Every call returns usage, which the stage converts into cost entries with `priceUsage`.

### 3.4 Rendering

Layout is SVG, motion is FFmpeg.
Each beat becomes a 1080x1920 frame composed from the template, product imagery, and text, rasterised with resvg using bundled fonts.
FFmpeg animates frames (push-in, pan), cross-fades between beats, mixes voice-over and a licensed music bed, and encodes H.264 + AAC.
The caption stage renders each cue as a transparent overlay and burns it in, and also writes a WebVTT sidecar.
This keeps the renderer portable (no font or libass differences between machines) and fast enough for CPU-only render nodes.
Remotion stays an option for motion-heavy templates behind the same `Template` contract, see [ADR 005](adr/005-ffmpeg-svg-renderer.md).

### 3.5 Channels

```ts
interface ChannelAdapter {
  kind: ChannelKind;
  publish(request: PublishRequest): Promise<PublishResult>;
  fetchMetrics(publication: PublishedRef, day: Date): Promise<DailyMetrics>;
}
```

- `file_export` writes the MP4, captions, thumbnail, and a JSON post manifest to storage, ready for a CMS or manual upload.
- `tiktok_shop` and `instagram_reels` are sandbox adapters: they validate the payload against channel rules, return a sandbox post id, and synthesise metrics.
  They never make network calls.
  Replacing the sandbox with a real client is a contained change inside one file per channel once authorised API access exists.

## 4. Data model

```mermaid
erDiagram
  BRAND ||--o{ PRODUCT : sells
  BRAND ||--o{ CHANNEL : owns
  BRAND ||--o{ CAMPAIGN : runs
  CAMPAIGN ||--o{ BATCH : groups
  BATCH ||--o{ CONTENT_ITEM : contains
  PRODUCT ||--o{ CONTENT_ITEM : featured_in
  CHANNEL ||--o{ CONTENT_ITEM : targets
  PRODUCT ||--o{ MEDIA_ASSET : pictured_in
  CONTENT_ITEM ||--o{ STAGE_RUN : attempts
  CONTENT_ITEM ||--o{ COST_ENTRY : costs
  CONTENT_ITEM ||--o{ REVIEW : reviewed_by
  CONTENT_ITEM ||--o{ PUBLICATION : published_as
  PUBLICATION ||--o{ METRIC_SNAPSHOT : measured_by
  CONTENT_ITEM ||--o{ DEAD_LETTER : failed_with

  CONTENT_ITEM {
    uuid id
    text state
    int run
    text template_id
    jsonb script
    jsonb compliance
    jsonb qc
    real risk
    jsonb outputs
    jsonb failure
  }
  MEDIA_ASSET {
    uuid id
    text kind
    text storage_key
    jsonb licence
    jsonb tags
  }
  COST_ENTRY {
    uuid item_id
    text stage
    text kind
    float amount_usd
    bool estimated
  }
  METRIC_SNAPSHOT {
    uuid publication_id
    date day
    int views
    int clicks
    int orders
    int commission_cents
    int settled_commission_cents
  }
  AUDIT_EVENT {
    text entity
    uuid entity_id
    text action
    text from_state
    text to_state
    text actor
  }
```

Profit per asset is `settled commission - cost ledger total`, rolled up to product and campaign with plain SQL.
Commission is counted as revenue only once the channel reports it as settled, so returns and cancellations never inflate profit.

## 5. Scaling path

The capacity planner in `packages/core/src/capacity-model.ts` produces the numbers below from stated assumptions (120 vCPU-seconds of render per attempt, 45 seconds of review per asset, 80% approval, 4% pipeline failure, a 10-hour production window).
They are estimates for planning; the simulator page recomputes them live.

| | 100 approved/day (pilot) | 1,000 approved/day (scale) | 10,000 approved/day (factory) |
| --- | --- | --- | --- |
| Started per day | ~130 | ~1,300 | ~13,000 |
| Render compute | ~5 vCPU-h, 1 node | ~47 vCPU-h, 2 nodes (4 vCPU) | ~470 vCPU-h, ~20 nodes, spot |
| Worker topology | One worker process serves every queue | One deployment per stage group, render pool autoscaled on queue depth | Queues partitioned by brand and channel, dedicated render farm |
| Review | 100% human, 1 reviewer | 100% human, risk-ranked lanes, ~3 reviewers + 1 lead | Risk-sampled (all high-risk + 15% of low-risk, about 30% overall), ~8 reviewers + 1 lead |
| Ops staffing | 1 engineer (part-time on-call) | 2 engineers, on-call rotation | 4 engineers, 24/7 rotation, QA analyst |
| Est. cost per approved asset | ~$0.13 | ~$0.13 | ~$0.08 |
| Storage growth | ~44 GB/month | ~440 GB/month | ~4.4 TB/month, lifecycle to cold storage after 90 days |

```mermaid
flowchart LR
  subgraph T1[100/day]
    A1[1 worker process<br/>all queues] --> A2[1 reviewer<br/>100% review]
  end
  subgraph T2[1,000/day]
    B1[stage worker pools<br/>autoscale on queue depth] --> B2[render pool x2]
    B2 --> B3[3 reviewers + lead<br/>risk-ranked lanes]
  end
  subgraph T3[10,000/day]
    C1[queues partitioned<br/>by brand and channel] --> C2[spot render farm x20]
    C2 --> C3[risk-sampled review<br/>8 reviewers + lead + QA analyst]
  end
  T1 -->|validate yield, cost, defect rate| T2 -->|prove sampling is safe| T3
```

### 5.1 What changes at each step

**Validating 100/day (pilot).**

- Run two weeks at 100 approved per day on one host.
- Measure: approval rate, defect rate found in review, failure rate per stage, cost per approved asset, review seconds per asset, time from batch to approved.
- Exit criteria: approval rate above 75%, pipeline failure below 5%, cost per approved asset within 20% of the model, zero compliance escapes found in a 10% post-publish audit.

**Moving to 1,000/day (scale).**

- Worker pools: split `WORKER_QUEUES` into three deployments (LLM-bound, CPU-bound, outbound) and autoscale render replicas on queue depth.
- Provider limits: per-provider concurrency caps, request budgets, and a circuit breaker so a provider outage fails fast instead of burning retries.
- Caching: cache scripts by product facts + template + angle; reuse rendered intro and end cards per product.
- Cost controls: a daily spend budget per brand; the batch API refuses new work past it.
- Review: still 100%, but the queue is ordered by risk and reviewers can approve low-risk assets in bulk after watching them; track reviewer agreement with a 5% double-review sample.
- Staffing: about 3 reviewers and 1 QA lead per shift; 2 engineers sharing on-call.

**Moving to 10,000/day (factory).**

- Queue partitioning: one queue set per brand and channel so a noisy brand cannot starve others, and so throughput can be bought per partition.
- Render farm: spot or preemptible CPU nodes; jobs are idempotent and resumable, so preemption only costs a retry.
- Review: switch `REVIEW_POLICY` to `risk_sampled`; high-risk and new-template assets always go to a human, low-risk assets are sampled, auto-approved assets are audited after publishing, and the sample rate tightens automatically if the defect rate rises.
- Data: partition `cost_entries`, `audit_events`, and `metric_snapshots` by month; move analytics to a warehouse fed by change data capture.
- Storage: lifecycle rules move drafts to cold storage after 30 days and delete them after 90.
- Staffing: about 8 reviewers, a QA lead, a QA analyst for audits and calibration, 4 engineers on a 24/7 rotation, and a creator-relations owner for licensed media supply.

## 6. Security and compliance boundaries

- Mutating API endpoints require `x-api-key` when `API_KEY` is set.
- Secrets come from environment variables only; the repo ships `.env.example`.
- Media without a valid licence record cannot pass the compliance stage.
- Sandbox channel adapters have no network code at all.
- Every decision (who approved, what changed, which checks ran) is in the audit log.
