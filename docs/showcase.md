# Showcase media

Thirteen images of the operator console, each 1600x900 and under 1 MB, in [docs/images/showcase](images/showcase).
The UI evidence is captured from the real console running on demo data. Headlines, framing and product-preview arrangements are presentation graphics. The cover and mobile montage combine current render frames with saved console captures; review and QC posters use focused panels from the walkthrough. These are labelled composites, rather than new live-stack captures.

All brands, products, and numbers are fictional demo data.
Channel results and commissions are synthetic sandbox data. Historical throughput is seeded; money figures are price-book estimates, not provider invoices. The capacity planner uses inherited assumptions, not a HyperFrames benchmark.

## Images and captions

Each caption is one line, ready to paste under the image in a portfolio.

| Image | File | Caption |
| --- | --- | --- |
| <img alt="Cover" src="images/showcase/cover.png" width="260"> | `cover.png` | AI content engine for e-commerce: product feed in, reviewed short videos out, as one self-hosted pipeline with an API, an operator console, and n8n workflows. |
| <img alt="Production board" src="images/showcase/board.png" width="260"> | `board.png` | Live production board: every video tracked through script, sourcing, compliance, render, captions, QC, and review, with p95 times and retry rates per stage. |
| <img alt="Batch builder" src="images/showcase/batch.png" width="260"> | `batch.png` | Batch builder: pick products, variants, and templates, and see the cost estimate before anything runs. |
| <img alt="Human review" src="images/showcase/review.png" width="260"> | `review.png` | Human-in-the-loop review: riskiest videos first, one key to approve, reject, or edit, with the script, checks, licences, and cost next to the player. |
| <img alt="Compliance and QC" src="images/showcase/compliance.png" width="260"> | `compliance.png` | Automated compliance and QC: banned claims, price accuracy, disclosure, media licences, and channel limits are checked before a person looks. |
| <img alt="Licensed media" src="images/showcase/licences.png" width="260"> | `licences.png` | Licensed media library: every file carries its licence and the channels it is cleared for, and restricted files are blocked with the reason. |
| <img alt="Publishing" src="images/showcase/publishing.png" width="260"> | `publishing.png` | Publishing through channel adapters: file export is live, and the TikTok Shop and Instagram Reels adapters validate every video in sandbox. |
| <img alt="Unit economics" src="images/showcase/analytics.png" width="260"> | `analytics.png` | Reporting UI: estimated cost per approved video and seeded/synthetic commission, profit and approval history. |
| <img alt="Capacity planner" src="images/showcase/capacity.png" width="260"> | `capacity.png` | Capacity model: estimated machines, reviewers and monthly cost for a target; calibrate it on your own host. |
| <img alt="Automation" src="images/showcase/automation.png" width="260"> | `automation.png` | Automation with n8n: webhooks drive workflows for new products, review notifications, and a daily report. |
| <img alt="Mobile, dark" src="images/showcase/mobile.png" width="260"> | `mobile.png` | Mobile console captures: board and analytics, alongside a current vertical-render preview. |
| <img alt="Mobile, light" src="images/showcase/mobile-light.png" width="260"> | `mobile-light.png` | Every page works at 390px: the batch builder, publishing, and the capacity planner in the light theme. |
| <img alt="Light and dark" src="images/showcase/themes.png" width="260"> | `themes.png` | Light and dark review panels from the same console design system, composed from recorded captures. |

## How they are made

The original console captures come from a dev-only page, `apps/web/showcase.html`.
It is not part of the production build.
Each slide sets a headline around one or more same-origin frames of the live console, so what you see is whatever the API is serving at that moment.

1. Start the stack with `docker compose up -d --build --wait`, then the console with `pnpm dev`.
2. Open [localhost:5173/showcase.html](http://localhost:5173/showcase.html) for the list of slides.
3. Open a slide, for example `showcase.html?slide=review`, in a 1600x900 viewport.
4. Wait until `document.documentElement.dataset.ready` is `"true"`, which means every frame has loaded and settled.
5. Take a screenshot at device scale factor 2 and scale it down to 1600x900.

Slides are defined in `apps/web/src/showcase/slides.tsx`, and their layout in `apps/web/src/showcase/showcase.css`.
A slide can drive its page into a state first, such as filling in the batch builder or opening the checks tab.

Three slides depend on what the stack is doing:

- `board` is best captured while a batch is running, so the stage lanes have work in them.
- `publishing` lists approved videos only after some have been approved in review.
- `cover` picks five rendered frames from videos in review or published, so it needs at least one finished batch.

## Product videos

These current files are local re-renders of saved queue script, media and cue inputs through the default HyperFrames render/caption functions. The original queue records remain as source evidence; their timings and costs do not measure the regenerated files. The host regeneration ran with the API stack and Docker stopped. Each MP4 has a project-generated music bed and a silent test-provider voice track; caption timing is derived from the script rather than speech alignment. Product art and brands are fictional. No stock-media rights or paid-provider production is implied.

| Treatment | Video | Poster | Captions | File QC |
| --- | --- | --- | --- | --- |
| Spotlight / linen shirt | [18.23 s MP4](assets/videos/spotlight.mp4) | [WebP](assets/videos/spotlight.webp) | [VTT](assets/videos/spotlight.vtt) | 1080×1920, 30 fps, −14.4 LUFS, no black frames |
| Three reasons / serum | [17.53 s MP4](assets/videos/three-reasons.mp4) | [WebP](assets/videos/three-reasons.webp) | [VTT](assets/videos/three-reasons.vtt) | 1080×1920, 30 fps, −14.4 LUFS, no black frames |
| Creator captions / pour-over | [18.23 s MP4](assets/videos/ugc-captions.mp4) | [WebP](assets/videos/ugc-captions.webp) | [VTT](assets/videos/ugc-captions.vtt) | 1080×1920, 30 fps, −14.4 LUFS, no black frames |

[Measured render report](assets/videos/render-report.json) records current per-file QC and measured render/caption time, with earlier pipeline timings/costs nested separately as historical source evidence. Elapsed time includes any local render-lock wait; it is not a CPU-utilization measurement.

The MP4s are compressed for repository use. `demo.gif`, `frames.jpg`, the export thumbnail, manifest/VTT excerpts, API docs, n8n editor and all thirteen console posters were regenerated from this local session; the affected preview posters were then revised using current render frames and focused evidence panels. Manifest and caption images show readable excerpts from actual exported files. The thumbnail is regenerated from the current re-render; the older recorded export remains the publication evidence.

Reproduce with Node ≥22.19, FFmpeg and a local Chromium: install dependencies, start the stack, seed demo data, create a batch and wait for review as described in the main README. `VIDEO_RENDERER=hyperframes` is the default; `VIDEO_RENDERER=svg` selects the retained fallback. The engine is persisted per item so captioning follows the draft renderer even after a configuration change. The Docker image includes Chromium. No HyperFrames account is required.

## Walkthrough film

A separate 2:43, 1920×1080 captioned walkthrough was composed with HyperFrames from Playwright screen footage and 2× screen captures. The long MP4 stays outside git; its poster is [client-demo.webp](images/client-demo.webp). Complete evidence panels are enlarged without cropping through UI text. REAL/TEST metadata occupies a separate band. Isolated scenes render sequentially and concatenate before the continuous music mix. The film ends with the three product videos linked above and the public repository URL.

The film labels the following boundary throughout:

| Label | What the code actually implements |
| --- | --- |
| REAL | CSV/API ingestion, Postgres records, BullMQ queues, local HyperFrames/FFmpeg rendering, burned captions + VTT, final-file QC, human approval and S3 file export |
| TEST | Deterministic LLM/vision adapters, silent fake TTS, fictional catalogue and demo licence records, seeded historical analytics, sandbox social publishing and synthetic commissions |
| ESTIMATE / PLANNING | Price-book USD values and CPU-seconds estimated as elapsed seconds × configured FFmpeg threads; capacity assumptions inherited from the original renderer |
| DISABLED / TO BUILD | Outbound n8n chat is disabled in the capture. Live social publishing and commission/partner integrations remain to build. |

The error example is a retained local failure followed by a successful render retry, not a simulated error row. History shows each actual attempt's status, duration and error. The successful-stage cost ledger remains separate: it does not charge failed attempts. Rendering and captioning audit events record actual elapsed wall time; no paid provider calls were made.

Evidence sources: `apps/worker/src/stage-runner.ts`, render/caption/QC stages, `packages/providers/src/fake/`, `packages/channels/src/`, the API seed and analytics routes, and the committed n8n workflow JSON. Webhooks are unsigned; the film makes no signing claim.
