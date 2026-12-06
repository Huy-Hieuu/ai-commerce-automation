# Showcase images

Thirteen images of the operator console, each 1600x900 and under 1 MB, in [docs/images/showcase](images/showcase).
Every one is the real console running on the demo data.
Nothing is mocked or drawn: the headline is set around live pages from the stack that `docker compose up` starts.

All brands, products, and numbers are fictional demo data.
Channel results are from sandbox adapters, and money figures are estimates from the price book.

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
| <img alt="Unit economics" src="images/showcase/analytics.png" width="260"> | `analytics.png` | Unit economics dashboard: cost per approved video, settled commission, profit, and approval rate, all from one cost ledger. |
| <img alt="Capacity planner" src="images/showcase/capacity.png" width="260"> | `capacity.png` | Capacity planner: the machines, reviewers, and monthly cost behind any target from 100 to 10,000 approved videos a day. |
| <img alt="Automation" src="images/showcase/automation.png" width="260"> | `automation.png` | Automation with n8n: signed webhooks drive workflows for new products, review notifications, and a daily report. |
| <img alt="Mobile, dark" src="images/showcase/mobile.png" width="260"> | `mobile.png` | Fully responsive: the production board, the review workstation, and analytics on a phone. |
| <img alt="Mobile, light" src="images/showcase/mobile-light.png" width="260"> | `mobile-light.png` | Every page works at 390px: the batch builder, publishing, and the capacity planner in the light theme. |
| <img alt="Light and dark" src="images/showcase/themes.png" width="260"> | `themes.png` | Light and dark themes from one design token file, with the design system written down in DESIGN.md. |

## How they are made

The images come from a dev-only page, `apps/web/showcase.html`.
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
