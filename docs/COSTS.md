# Cost model

All numbers in this document are estimates for planning.
They come from the defaults in `packages/core/src/cost-model.ts` (`DEFAULT_PRICE_BOOK`, `DEFAULT_WORKLOAD`, `DEFAULT_YIELD`).
Replace them with negotiated prices and measured workloads. The ledger prices reported usage; it does not reconcile provider invoices.

## 1. What we count

Successful stages write rows to `cost_entries` with a kind, a quantity, a unit, an amount in USD, and an `estimated` flag.

| Kind | Unit | Estimated price (default) | Written by |
| --- | --- | --- | --- |
| `llm` | tokens | $0.40 per 1M input, $1.60 per 1M output | script stage |
| `vision` | images | $0.002 per image | source stage |
| `image` | images | $0.04 per generated image | source stage |
| `tts` | characters | $15 per 1M characters | render stage |
| `render` | vCPU-seconds | $0.000012 per vCPU-second (about $0.043 per vCPU-hour) | render and caption stages |
| `storage` | GB-months | $0.023 per GB-month | caption stage (final size x retention) |
| `review` | seconds | $4.50 per reviewer hour, fully loaded | review decision |

With the fake provider, usage is still reported (token counts are estimated from text length), so the demo ledger has realistic shapes.
Those rows are marked `estimated = true`.

## 2. Formulas

Let:

- `G` = machine cost of one started asset, including retries.
- `R` = human review cost of one reviewed asset.
- `f` = share of started assets that fail permanently.
- `a` = share of produced assets that are approved.
- `r` = share of produced assets a human reviews (1 for 100% review).
- `o` = retry overhead (extra compute share spent on retried attempts).

Then:

```text
G = (llm + vision + image + tts + render + storage) x (1 + o)
started per approved  = 1 / ((1 - f) x a)
reviewed per approved = r / a
cost per approved     = G / ((1 - f) x a) + R x r / a
```

Measured cost per approved asset is simply:

```text
measured cost per approved = sum(cost_entries.amount_usd) / count(approved or published items)
```

Failed and rejected assets are not dropped from the numerator, so waste is charged to the assets that did ship.

Profit uses settled commission only:

```text
profit per asset = settled commission - cost ledger total for that asset
```

## 3. Worked example (defaults)

Per started asset (one 15 to 25 second vertical video):

| Line | Quantity | Cost |
| --- | --- | --- |
| Script (LLM) | 2,500 input + 900 output tokens | $0.00244 |
| TTS voice-over | 600 characters | $0.00900 |
| Generated background | 0.5 images on average | $0.02000 |
| Vision ranking | 4 images | $0.00800 |
| Render + caption burn-in | 120 vCPU-seconds | $0.00144 |
| Storage | 12 MB for 6 months | $0.00162 |
| **Machine cost `G`** (with 8% retry overhead) | | **$0.0459** |
| Review `R` | 45 seconds at $4.50/hour | $0.05625 |

With `f = 4%`, `a = 80%`, `r = 100%`:

```text
cost per approved = 0.0459 / (0.96 x 0.80) + 0.05625 x 1 / 0.80
                  = 0.0598 + 0.0703
                  = $0.130
```

Breakdown per approved asset: review $0.070, generated image $0.028, TTS $0.013, vision $0.011, LLM $0.003, storage $0.002, render $0.002.

Takeaways:

- Human review is more than half of the cost at 100% review; reviewer speed and approval rate matter more than model prices.
- Raising approval rate from 80% to 90% saves more than halving every model price.
- Rendering on CPU is a rounding error at this length; it does not justify GPU rendering until templates get much heavier.
- Generated imagery is the biggest machine cost, so it is used only when a product has too few licensed images.

The assessment-sized run (5 products to 20 videos) costs about 20 x $0.046 = $0.92 of machine cost plus about $1.13 of review time (estimate).

## 4. Cost at scale (estimates)

| Approved per day | Review policy | Cost per approved | Cost per day | Cost per 30 days |
| --- | --- | --- | --- | --- |
| 100 | 100% human | $0.13 | $13 | $390 |
| 1,000 | 100% human, risk-ranked | $0.13 | $130 | $3,900 |
| 10,000 | risk-sampled (about 30% human) | $0.08 | $809 | $24,300 |

These exclude fixed costs: hosting baseline (database, Redis, object storage, monitoring), engineering salaries, and creator fees for licensed media.
At 1,000 per day a reasonable fixed baseline is a managed Postgres, a managed Redis, two 4 vCPU render nodes, and object storage, which is small next to staff cost.

## 5. Proposed cost controls

These are future production controls, not implemented guarantees. Current queues provide bounded retries/timeouts and per-stage concurrency; the following remain to build or configure:

- Daily spend budget per brand, checked by the batch API before work is accepted.
- Provider concurrency caps and circuit breakers so outages do not multiply retries.
- Script cache keyed by product facts, template, and angle.
- Generated images only when licensed product images are insufficient.
- Per-template approval rate tracking; templates below 60% approval are paused.
- Storage lifecycle: drafts to cold storage after 30 days, deleted after 90.

## 6. Break-even per asset

```text
break-even settled commission per approved asset = cost per approved asset
```

At $0.13 per approved asset and a 10% commission on a $20 item ($2 per order), an asset breaks even at about one settled order per 15 approved assets.
The analytics page tracks this per product and per template so the operator can stop producing for products that never convert.

## Renderer measurement boundary

HyperFrames render and caption audit events record measured wall seconds. Ledger render usage remains an estimate: elapsed seconds × `RENDER_THREADS`, priced by the configured price book. It includes neither a paid-provider invoice nor an operating-system CPU measurement. Failed attempt duration/error is retained in `stageRuns`, but the ledger currently records costs only for successful stage outcomes. The seeded history and sandbox commission/analytics figures are synthetic. Capacity defaults predate HyperFrames; benchmark your own render host before using them for commitments.
