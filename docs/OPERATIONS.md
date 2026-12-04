# Operations

How the engine is run day to day: service levels, failure handling, the approval policy, compliance rules, and runbooks.

## 1. Service levels

| SLO | Target | Measured from |
| --- | --- | --- |
| Batch to review-ready | 95% of items in `review` within 30 minutes of batch creation (pilot) | `audit_events` timestamps |
| Pipeline success | At least 95% of started items reach `review` without manual action | `content_items.state`, `dead_letters` |
| Stage failure rate | Below 2% per stage after retries | `stage_runs` |
| Review latency | 90% of assets reviewed within 4 business hours | `reviews.created_at - review entry` |
| Publish accuracy | 100% of published assets have an approval record | `publications` join `reviews` |
| Compliance escapes | 0 published assets with a banned claim or unlicensed media | post-publish audit sample |
| API availability | 99.5% monthly | load balancer health checks |

Error budget: when the pipeline success SLO is missed for two days in a row, new batch volume is frozen at the current level until the top failure cause is fixed.

## 2. Failure handling

| Failure | Behaviour | Operator action |
| --- | --- | --- |
| Provider timeout or 5xx | Retried with exponential backoff up to the stage limit | None unless the dead-letter count grows |
| Provider returns invalid JSON | Retried; the prompt includes the validation error on the next attempt | Check prompt or model version if persistent |
| Compliance block (banned claim, unsupported claim, unlicensed media) | Not retried; item goes to `failed` with the report | Edit the script or fix the licence, then save; the item re-enters compliance |
| Render or FFmpeg crash | Retried; outputs use deterministic keys so partial files are overwritten | Inspect `stage_runs.error`; retry from the console |
| QC fail (silence, wrong resolution, unreadable captions) | Not retried automatically when deterministic; item goes to `failed` | Edit or retry after a template fix |
| Worker killed mid-job | BullMQ marks the job stalled and re-delivers it; the state check makes the re-run safe | None |
| Enqueue lost after a database commit | The reconciler re-enqueues items stuck past their stage timeout | None |
| Channel publish error | Retried; then the item goes to `failed` at stage `publish` | Retry from the console after checking the channel status |
| Redis lost | Item state is in Postgres; the reconciler rebuilds queues | Restore Redis, wait one reconciler cycle |

## 3. Approval policy

- No asset is published without an approval record.
  The record is either a human review (`reviews` row) or a policy auto-approval with the policy version in the audit log.
- Pilot and scale tiers use `REVIEW_POLICY=all`: every asset is watched end to end by a trained reviewer.
- The factory tier uses `REVIEW_POLICY=risk_sampled:<threshold>:<rate>`.
  Assets at or above the risk threshold always get a human.
  Below it, a deterministic sample gets a human and the rest are auto-approved and included in the post-publish audit.
- Risk goes up for sensitive categories (beauty, health, supplements, baby, electronics), compliance or QC warnings, many product claims, and new templates.
- Reviewers can approve, reject with a reason, or edit the script.
  An edit sends the item back through compliance, render, captions, and QC, so an edited asset is always re-checked.
- Reviewer checklist: product shown matches the listing; every claim is true for this product; prices and discounts match today's listing; captions are readable and in sync; audio is clean; disclosure is present; nothing looks misleading.

## 4. Compliance

### 4.1 Authorised media

- Every file in the media library has a licence record: type (owned, generated, cc0, licensed, creator authorised, brand supplied), holder, proof reference, expiry, channels covered, and commercial use.
- The compliance stage blocks any render that would use a file whose licence is expired, does not cover the target channel, has no proof reference, or does not allow commercial use.
- Creator media requires a signed authorisation that names the channels and the term; the contract id is the proof reference.
- Generated media records the provider and run id, so its origin is traceable.

### 4.2 Claim checks

- Each product has an approved claims list (id and wording) maintained by the brand or the operator.
- The script model must declare which claim ids it used; compliance rejects any claim id not on the list.
- Any price, percentage, or currency figure in the script must appear in the product facts.
- A banned-phrase scanner blocks medical claims, guarantees, clinical or regulatory endorsements, absolute superlatives, weight-loss results, fake scarcity, price superlatives, and absolute safety or purity claims.
- QC runs the banned-phrase scan again on the final caption text, so an edit cannot slip one through.

### 4.3 Platform rules

- Channel rules (duration bounds, resolution, caption length, hashtag count, disclosure) live in `packages/core/src/channel-rules.ts`.
- Affiliate content carries a disclosure (`#ad`, `#affiliate`, or equivalent) on channels that require it.
- Posting happens only through authorised accounts with API access granted to the business; there is no scraping, no account automation outside official APIs, and no engagement manipulation.
- The rule values in code are defaults and must be checked against each platform's current policy before going live.

## 5. Runbooks

### 5.1 Dead-letter queue is growing

1. Open the console Operations view or `GET /api/dead-letters`.
2. Group by stage and error message.
3. Provider errors: check the provider status page and the circuit breaker; lower `WORKER_CONCURRENCY_<STAGE>` if rate-limited.
4. Render errors: run the failing item locally with `pnpm --filter @aca/worker exec tsx src/dev/render-one.ts <itemId>` and read the FFmpeg stderr in `stage_runs.error`.
5. After the fix, retry from the console (single item) or `POST /api/dead-letters/retry` (all for a stage).

### 5.2 Items stuck in a stage

1. Check worker health and queue depth with `GET /api/health/queues`.
2. If a worker for that queue is not running, start one with `WORKER_QUEUES=<stage>`.
3. The reconciler re-enqueues items older than the stage timeout; wait one cycle (60 seconds).

### 5.3 Cost per approved asset jumps

1. Analytics, cost breakdown by stage and kind.
2. Common causes: approval rate dropped (waste is spread over fewer approvals), a provider price change, retries spiking on one stage.
3. Lower batch volume or pause the template with the lowest approval rate until fixed.

### 5.4 A compliance escape is found after publishing

1. Unpublish through the channel's own tools immediately.
2. Add the phrase or pattern to the banned list or the product's claim list, with a test.
3. Search approved and scheduled items for the same phrase and send them back to review.
4. Record the incident and the reviewer involved; raise the sampling rate for that category for two weeks.

### 5.5 Scaling up a tier

Follow the checklist in [ARCHITECTURE.md section 5.1](ARCHITECTURE.md#51-what-changes-at-each-step) and confirm the exit criteria of the current tier first.

## 6. Daily rhythm

| When | Who | What |
| --- | --- | --- |
| 08:30 | Ops lead | Review the daily report (n8n), dead letters, spend versus budget |
| 09:00 | Ops lead | Create the day's batches from new and best-selling products |
| 09:00 to 17:00 | Reviewers | Work the review queue, highest risk first |
| 17:00 | Ops lead | Schedule approved assets across the next day's posting slots |
| Weekly | QA lead | Calibration session on a sample of approved and rejected assets; update claim lists |
| Weekly | Ops lead | Profitability review per product and template; retire losers, scale winners |
