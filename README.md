<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/wordmark-dark.svg">
    <img alt="ai-commerce-automation" src="docs/assets/wordmark-light.svg" width="560">
  </picture>
</p>

<p align="center">
  <strong>An open-source content engine for commerce teams.</strong><br>
  Feed it product data and get back original, licence-checked short videos that a person approves before they go out.
</p>

<p align="center">
  <a href="https://github.com/Huy-Hieuu/ai-commerce-automation/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/Huy-Hieuu/ai-commerce-automation/actions/workflows/ci.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-2f6b5e.svg"></a>
  <img alt="Node 22+" src="https://img.shields.io/badge/node-%E2%89%A522-3b5bd6.svg">
  <img alt="TypeScript 5.9" src="https://img.shields.io/badge/TypeScript-5.9-3178c6.svg">
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="docs/ARCHITECTURE.md">Architecture</a> ·
  <a href="docs/OPERATIONS.md">Operations</a> ·
  <a href="docs/COSTS.md">Costs</a> ·
  <a href="docs/adr/README.md">Decisions</a> ·
  <a href="#roadmap">Roadmap</a>
</p>

<p align="center">
  <img alt="Content engine: product feed in, reviewed short videos out. Five frames from rendered videos, the eight pipeline stages, and the headline numbers from the demo data" src="docs/images/showcase/cover.png">
</p>

## What it does

- **Turns a product into videos.** Give it a product (JSON, CSV, or a product page URL) and it writes a script, picks licensed media, renders a 1080x1920 video with voiceover, music, and captions, then checks it.
- **Keeps a person in charge.** Every video stops in a review queue. Reviewers approve, reject with a reason, or edit the script, and edits re-run the checks and the render.
- **Refuses what it cannot back up.** Claims must come from the product sheet, prices must match, media must be licensed for the channel, and the `#ad` disclosure must be present when the selected channel requires it.
- **Publishes through adapters.** File export writes a ready-to-post package today. TikTok Shop and Instagram Reels are sandbox adapters that validate and never post.
- **Tracks usage, costs, and revenue.** Successful stages and review write usage to a price-book ledger, which rolls up by product, template, campaign, and brand. The offline demo uses estimated provider/CPU costs and synthetic channel revenue.

## A look around

Every image is the real console on the demo data, captured from the stack that `docker compose up` starts.
The design system behind it is written down in [DESIGN.md](DESIGN.md).
Captions for each image are in [docs/showcase.md](docs/showcase.md).

<table>
  <tr>
    <td width="50%" valign="top"><a href="docs/images/showcase/board.png"><img alt="The production board with a batch in flight: one lane per pipeline stage, with p95 times and retry rates" src="docs/images/showcase/board.png"></a><br><sub><b>Production board.</b> One lane per stage, with live p95 times and retry rates.</sub></td>
    <td width="50%" valign="top"><a href="docs/images/showcase/batch.png"><img alt="The batch builder: products, variants, templates, and a cost estimate before anything runs" src="docs/images/showcase/batch.png"></a><br><sub><b>Batch builder.</b> Products, variants, templates, and the cost before anything runs.</sub></td>
  </tr>
  <tr>
    <td valign="top"><a href="docs/images/showcase/review.png"><img alt="The review workstation: queue, video player, and the evidence panel with approve, reject, and edit" src="docs/images/showcase/review.png"></a><br><sub><b>Human review.</b> Riskiest first, one key to approve, reject, or edit.</sub></td>
    <td valign="top"><a href="docs/images/showcase/compliance.png"><img alt="The checks tab of a video in review: compliance and QC results next to the player" src="docs/images/showcase/compliance.png"></a><br><sub><b>Compliance and QC.</b> Claims, prices, disclosure, and the rendered file, checked by machine first.</sub></td>
  </tr>
  <tr>
    <td valign="top"><a href="docs/images/showcase/licences.png"><img alt="The media library: every file with its licence and the channels it is cleared for" src="docs/images/showcase/licences.png"></a><br><sub><b>Licensed media.</b> Every file carries its licence and the channels it is cleared for.</sub></td>
    <td valign="top"><a href="docs/images/showcase/publishing.png"><img alt="The publishing page: channel adapters with their rules, and approved videos ready to send" src="docs/images/showcase/publishing.png"></a><br><sub><b>Publishing.</b> File export is live. TikTok Shop and Instagram Reels validate in sandbox.</sub></td>
  </tr>
  <tr>
    <td valign="top"><a href="docs/images/showcase/analytics.png"><img alt="The analytics page: cost per approved video, settled commission, profit, and videos reviewed per day" src="docs/images/showcase/analytics.png"></a><br><sub><b>Unit economics.</b> Estimated costs with seeded and sandbox reporting.</sub></td>
    <td valign="top"><a href="docs/images/showcase/capacity.png"><img alt="The capacity planner at 1,000 approved videos a day: machines, people, and money" src="docs/images/showcase/capacity.png"></a><br><sub><b>Capacity planner.</b> Machines, reviewers, and cost for any daily target.</sub></td>
  </tr>
  <tr>
    <td valign="top"><a href="docs/images/showcase/automation.png"><img alt="The imported Review notifications workflow in the running local n8n" src="docs/images/showcase/automation.png"></a><br><sub><b>Automation.</b> Webhooks out, n8n workflows in.</sub></td>
    <td valign="top"><a href="docs/images/showcase/themes.png"><img alt="The review page split on the diagonal between the light and dark themes" src="docs/images/showcase/themes.png"></a><br><sub><b>Light and dark.</b> Two themes from one token file.</sub></td>
  </tr>
  <tr>
    <td valign="top"><a href="docs/images/showcase/mobile.png"><img alt="The board, review, and analytics pages on three phones in the dark theme" src="docs/images/showcase/mobile.png"></a><br><sub><b>On a phone.</b> A tab bar, swipeable lanes, and the full review workstation.</sub></td>
    <td valign="top"><a href="docs/images/showcase/mobile-light.png"><img alt="The batch builder, publishing, and capacity pages on three phones in the light theme" src="docs/images/showcase/mobile-light.png"></a><br><sub><b>Every page at 390px.</b> Build a batch, check the channels, plan capacity.</sub></td>
  </tr>
</table>

## Architecture

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'primaryColor': '#f3f4f6', 'primaryTextColor': '#14181f', 'primaryBorderColor': '#5b6472', 'lineColor': '#5b6472', 'clusterBkg': '#ffffff', 'clusterBorder': '#c9ced6', 'fontFamily': 'ui-sans-serif, system-ui, sans-serif'}}}%%
flowchart LR
  subgraph Clients
    U[Operator console<br/>React + Vite]
    N[n8n, scripts, any HTTP tool]
  end
  U & N --> API[REST API<br/>Fastify + zod]
  API --> PG[(Postgres<br/>system of record)]
  API --> RQ[(Redis<br/>BullMQ queues)]
  RQ --> W[Workers<br/>one queue per stage]
  W --> PG
  W --> S3[(S3-compatible store<br/>media and renders)]
  W --> MP[Model providers<br/>fake · openai · compatible]
  W --> CH[Channel adapters]
  W -.->|webhooks| N
```

| Piece | Choice | Why |
| --- | --- | --- |
| Language | TypeScript, pnpm monorepo | One type system from API schema to worker. [ADR 001](docs/adr/001-typescript-monorepo.md) |
| State | Postgres + Drizzle | Items, runs, costs, reviews, and audit in one transactional store. [ADR 002](docs/adr/002-postgres-system-of-record.md) |
| Jobs | BullMQ on Redis | Per-stage queues scale and fail independently. [ADR 003](docs/adr/003-bullmq-stage-queues.md) |
| Render | Local HyperFrames + FFmpeg | Seekable HTML scenes, kinetic captions, bundled fonts; explicit SVG fallback. [ADR 014](docs/adr/014-hyperframes-local-renderer.md) |
| Storage | Any S3 API | SeaweedFS locally, managed object storage in production. |

The state machine, data model, and the scaling path from 100 to 10,000 approved videos a day are in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Quick start

You need Docker.
No API keys: the default providers run offline and cost nothing.

```bash
git clone https://github.com/Huy-Hieuu/ai-commerce-automation.git
cd ai-commerce-automation
docker compose up -d --build --wait
```

The first build takes a few minutes.
Then open the console at [localhost:8080](http://localhost:8080).
The API is on [localhost:3000/api](http://localhost:3000/api/health), with interactive docs at [localhost:3000/docs](http://localhost:3000/docs).
n8n, with the [example workflows](#automation-with-n8n), is on [localhost:5678](http://localhost:5678).
The database starts with three demo brands, twelve products, and three weeks of history.

In the console, open **New batch**, pick products, and choose **Make videos**.
The batch then moves across the production board.
Each lane is one pipeline stage, with its p95 time and the share of attempts that needed a retry.

Finished videos wait in **Review**, riskiest first, with the player, the script, every check, and the media licences side by side.
Approve with A, reject with R, or edit the script with E, which re-runs the checks and the render.
Approved videos go out from **Publishing**.

<p align="center">
  <img alt="Swagger UI for the content engine API" src="docs/images/api-docs.png" width="760">
</p>

Everything the console does goes through the API, so a script can do it too.
Turn five products into twenty videos (needs `jq`):

```bash
API=http://localhost:3000/api
CHANNEL=$(curl -s $API/channels | jq -r '.[] | select(.kind=="tiktok_shop") | .id')
PRODUCTS=$(curl -s $API/products | jq -c '[.[:5][].id]')
curl -s -X POST $API/batches -H 'content-type: application/json' \
  -d "{\"productIds\":$PRODUCTS,\"channelId\":\"$CHANNEL\"}" | jq '{batch: .batch.id, itemCount}'
```

Follow the batch with `curl -s $API/batches | jq '.[0].progress'`.
Each item stops in `review` with a video you can stream from `GET /api/files/<videoKey>`.
To use real models, set the provider variables from [.env.example](.env.example), for example `LLM_PROVIDER=openai` and `OPENAI_API_KEY`.

## How a video is made

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'primaryColor': '#f3f4f6', 'primaryTextColor': '#14181f', 'primaryBorderColor': '#5b6472', 'lineColor': '#5b6472', 'clusterBkg': '#ffffff', 'clusterBorder': '#c9ced6', 'fontFamily': 'ui-sans-serif, system-ui, sans-serif'}}}%%
flowchart TB
  subgraph gen ["Generation: one queue per stage"]
    direction LR
    IN[Product data] --> S[Script] --> M[Source media] --> C[Compliance] --> R[Render] --> K[Captions] --> Q[QC]
  end
  gen --> out
  subgraph out ["Review and publishing"]
    direction LR
    H{Human review} -->|approve| P[Publish]
    H -->|reject| X[Rejected]
    P --> F[File export] & T[TikTok Shop sandbox] & I[Instagram Reels sandbox]
    F & T & I --> A[Metrics and margin]
  end

  classDef script fill:#fbf3d0,stroke:#d4b21f,color:#14181f
  classDef source fill:#d8f1f5,stroke:#1fa9bd,color:#14181f
  classDef compliance fill:#dcf1e2,stroke:#38a35a,color:#14181f
  classDef render fill:#f6dff1,stroke:#b2479f,color:#14181f
  classDef caption fill:#f9dedb,stroke:#d24d43,color:#14181f
  classDef qc fill:#dfe5fa,stroke:#3b5bd6,color:#14181f
  class S script
  class M source
  class C compliance
  class R render
  class K caption
  class Q qc
```

Each box from Script to QC is its own queue.
An edit in review sends the item back to Compliance with the new script.
Every job is idempotent, retried with backoff, bounded by a timeout, and moved to a dead-letter table after its last attempt.
One state machine owns each item, and every state change writes an audit row in the same transaction.

## What comes out

<p align="center">
  <img alt="Three 9:16 product videos playing side by side, one per template" src="docs/images/demo.gif" width="640">
</p>

<p align="center">
  <sub>Three showcase jobs rendered by the real pipeline with offline <code>fake</code> providers. No hand editing of the output MP4s.</sub>
</p>

<p align="center">
  <img alt="Hook and CTA frames from the three local HyperFrames videos" src="docs/images/frames.jpg">
</p>

Three local HyperFrames treatments (`spotlight`, `three-reasons`, `ugc-captions`) across three fictional demo brands.
The sample films are 1080x1920 at 30 fps, with a large centred product hero, lower-third kinetic captions, persistent price and CTA.
HyperFrames 0.10.23 and GSAP are pinned; scenes use local assets and bundled fonts, with no account or cloud renderer.
Set `VIDEO_RENDERER=svg` for the retained resvg/FFmpeg renderer ([ADR 014](docs/adr/014-hyperframes-local-renderer.md)).

Watch the complete examples: [Spotlight](docs/assets/videos/spotlight.mp4), [Three reasons](docs/assets/videos/three-reasons.mp4), [Creator captions](docs/assets/videos/ugc-captions.mp4). The current files were re-rendered from saved pipeline inputs through the same renderer functions; the [render report](docs/assets/videos/render-report.json) separates these measurements from the original queue audit. Each includes burned kinetic captions; matching WebVTT and compressed posters are in [docs/assets/videos](docs/assets/videos). These examples use fictional products, generated art/music and silent test TTS, with no paid-provider calls.

A separate 2:43 system walkthrough shows real ingestion, queueing, rendering, QC, approval and file export, with TEST/ESTIMATE labels for offline providers, seeded analytics, sandbox publishing and capacity assumptions. The long MP4 is delivered separately, outside git; [showcase notes](docs/showcase.md#walkthrough-film) document the boundary and evidence.

<img alt="Poster for the captioned local system walkthrough" src="docs/images/client-demo.webp" width="640">

All product art and music are generated by the project, so the demo needs no third-party media.
Offline `fake` providers write deterministic scripts and supply silent TTS. No paid providers were called for these samples.
Render and caption audits store measured wall time; vCPU-seconds and USD in the ledger are estimates, not provider invoices.
Failed attempts appear in the stage report; the cost ledger currently records successful stage outcomes only.

An approved video exported through the file adapter is a folder that any CMS or scheduler can pick up: The thumbnail below follows the current render; manifest and VTT excerpts come from the recorded export.

<table>
  <tr>
    <td align="center" valign="top"><img alt="Regenerated thumbnail from the current render" src="docs/images/export-thumbnail.jpg" width="260"><br><sub><code>thumbnail.png</code> · regenerated sample</sub></td>
    <td align="center" valign="top"><img alt="Exported WebVTT captions" src="docs/images/export-captions.png" width="300"><br><sub><code>captions.vtt</code></sub></td>
  </tr>
  <tr>
    <td align="center" colspan="2"><img alt="Exported manifest.json with caption, hashtags, and file list" src="docs/images/export-manifest.png"><br><sub><code>manifest.json</code>, next to <code>video.mp4</code></sub></td>
  </tr>
</table>

## Cost, margin, and capacity

**Analytics** shows what each approved video costs, what it earns once commission settles, and where the pipeline loses time.
It covers videos reviewed per day, the funnel from views to orders, cost by kind, retries and p95 per stage, and profit by product, template, campaign, or brand.

**Capacity** answers "what does 1,000 approved videos a day take?" from the same price book the cost ledger uses.
Drag the slider from 100 to 10,000 a day to see render nodes, worker replicas, reviewers, and cost per approved video at each tier.
Its default assumptions at 1,000 a day plan 2 render nodes and 3 reviewers, at about $0.13 per approved video.
These are planning estimates inherited from the original renderer, not measured HyperFrames capacity; calibrate the assumptions with your own throughput.
Human review is more than half of that, which is why the review policy, not the model bill, is the main lever.

Prices in the demo are estimates from a configurable price book, and sandbox metrics are synthetic.
The formulas and a worked example are in [docs/COSTS.md](docs/COSTS.md).
Both pages read the API (`GET /api/analytics/*`, `GET /api/capacity/plan`), so the same numbers are available to scripts.

## Automation with n8n

`docker compose up` also starts [n8n](https://n8n.io) on [localhost:5678](http://localhost:5678) with three example workflows, already switched on:

- **New product to batch**: a webhook that saves a product and starts a batch for it.
- **Review notifications**: when a batch finishes or a video runs out of retries, a chat message with a link to the console.
- **Daily report**: every morning, yesterday's output, spend, settled commission, and the review backlog.

<p align="center">
  <img alt="The imported Review notifications workflow in local n8n; outbound chat is disabled for the demo" src="docs/images/n8n.png">
</p>

n8n is a client of the public API and the outbound webhooks, never part of the pipeline, so a down n8n never blocks production ([ADR 008](docs/adr/008-api-first-n8n-optional.md)).
Set `NOTIFY_WEBHOOK_URL` to a chat incoming webhook to receive the messages.
Payloads and a `curl` to try it are in [n8n/README.md](n8n/README.md).

## Repository layout

```text
apps/
  api/          REST API, ingestion, review actions, analytics, demo seed
  worker/       stage processors, publisher, metrics, reconciler
  web/          operator console: board, review, products, batches, library, publishing, analytics, capacity
packages/
  core/         domain rules: state machine, claims, compliance, QC, costs, capacity
  db/           Drizzle schema, migrations, transitions, cost ledger
  queue/        queue names, job ids, retry policy
  providers/    fake, openai, openai_compatible drivers
  render/       HyperFrames scenes, kinetic captions, SVG fallback, FFmpeg audio, probes
  channels/     file export and sandbox channel adapters
  storage/      S3 client
n8n/            example workflows and the script that loads them
docs/           plan, architecture, operations, costs, ADRs
tests/e2e/      the demo flow against a running stack
```

## Extending it

- **A new channel**: implement `ChannelAdapter` (`publish`, `dailyMetrics`) in `packages/channels` and register it in `createChannelAdapters`.
- **A new model backend**: add a driver to `DRIVERS` in `packages/providers/src/factory.ts`. Anything that speaks the OpenAI protocol already works through `openai_compatible` (vLLM, Ollama, LM Studio, gateways).
- **A new template**: add its HyperFrames scene treatment in `packages/render/src/hyperframes.ts` and a `Template` in `packages/render/src/templates` for the SVG fallback.
- **A new rule**: compliance, QC, and review policy are pure functions in `packages/core`, with unit tests next to them.

## Development

```bash
# Node >=22.19, FFmpeg and Chrome/Chromium are needed for local rendering.
pnpm install
docker compose up -d postgres redis s3   # infrastructure only
cp .env.example .env
pnpm dev                                 # api, worker, and console (localhost:5173) with reload
pnpm check                               # lint, typecheck, unit tests
pnpm e2e                                 # demo flow against the running stack
```

The end-to-end test makes 20 videos by default and allows 60 minutes for that batch. For the smaller CI-sized run, use `E2E_PRODUCTS=2 E2E_VARIANTS=2 pnpm e2e`. Local HyperFrames renders serialize per user; run the test against an otherwise idle worker.
CI runs it on a 2 x 2 batch with `E2E_PRODUCTS=2 E2E_VARIANTS=2`.

The showcase images are composed by a dev-only page, [localhost:5173/showcase.html](http://localhost:5173/showcase.html), around the live console.
How to regenerate them is in [docs/showcase.md](docs/showcase.md).

## Docs

- [Design](DESIGN.md): the console's design system, with colours, type, components, and rules for light and dark.
- [Showcase](docs/showcase.md): every showcase image with a one-line caption.
- [Plan](docs/PLAN.md): phases and what each one demos.
- [Architecture](docs/ARCHITECTURE.md): context, containers, pipeline, state machine, data model, scaling path.
- [Operations](docs/OPERATIONS.md): SLOs, failure handling, approval policy, compliance, runbooks.
- [Costs](docs/COSTS.md): cost per approved video, formulas, worked example.
- [Decisions](docs/adr/README.md): architecture decision records.

## Roadmap

- [x] Web console: live pipeline board, batch creator, review queue with player, asset library, publishing.
- [x] n8n workflows: new product to batch, review notifications, daily report.
- [x] Analytics and capacity pages in the console.
- [x] A written design system, light and dark themes, and a console that works at 390px.
- [ ] Real channel adapters behind the same interface once partner API access is in place.

## Contributing

Issues and pull requests are welcome.
Run `pnpm check` before opening a PR, and add an ADR under [docs/adr](docs/adr/README.md) for decisions that change the architecture.

## License

[MIT](LICENSE).
Bundled fonts are under the SIL Open Font License; see [packages/render/fonts](packages/render/fonts).
All demo media is generated by the project. HyperFrames registry adaptations and licences are listed in [packages/render/NOTICE.md](packages/render/NOTICE.md).
