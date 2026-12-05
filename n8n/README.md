# n8n workflows

Example automations on top of the content engine's REST API and webhooks.
The pipeline does not need n8n: every workflow here is a few HTTP calls you could make from any tool.

`docker compose up` starts n8n on [localhost:5678](http://localhost:5678).
On every start, [start.sh](start.sh) imports the files in [workflows/](workflows) and publishes them, so they are live without clicking anything.
The first time you open n8n it asks you to create a local owner account.

## The workflows

| Workflow | Trigger | What it does |
|---|---|---|
| [New product to batch](workflows/new-product-to-batch.json) | `POST /webhook/new-product` | Upserts the product and starts a batch for it through `POST /api/batches/from-product`. |
| [Review notifications](workflows/review-notifications.json) | System webhook `POST /webhook/aca-events` | When a batch finishes, posts "N videos are ready for review" with a link to the console. When a video runs out of retries, posts the stage and error. |
| [Daily report](workflows/daily-report.json) | Every day at 08:00 | Yesterday's approved, rejected and published counts, spend and settled commission, cost per approved video, the review backlog, and the most retried stage. |

Messages go to `NOTIFY_WEBHOOK_URL` (any chat incoming webhook that accepts `{"text": "..."}`).
When it is empty, the workflows take the "Notifications off" branch and the message stays in the execution log.

## Try it

Start a batch for a new product, the way a catalogue sync or a form would:

```bash
curl -s -X POST http://localhost:5678/webhook/new-product \
  -H 'content-type: application/json' \
  -d '{
    "product": {
      "brandSlug": "lune-atelier",
      "sku": "LUN-SCF-08",
      "title": "Washed Silk Scarf",
      "category": "fashion",
      "priceCents": 3400,
      "features": ["70 x 70 cm square", "Hand-rolled edges"],
      "claims": [{ "id": "silk", "text": "100% mulberry silk" }]
    },
    "variants": 2,
    "channel": "tiktok_shop"
  }'
```

The response is the saved product and the new batch.
About a minute later the batch finishes, the system calls `/webhook/aca-events`, and **Review notifications** writes the message.

## Configuration

The n8n container gets these from `docker-compose.yml`:

| Variable | Used for |
|---|---|
| `ACA_API_URL` | Base URL of the API, `http://api:3000/api` inside compose |
| `ACA_API_KEY` | Sent as `x-api-key` when `API_KEY` protects the API |
| `ACA_CONSOLE_URL` | Links in messages |
| `NOTIFY_WEBHOOK_URL` | Where messages go; empty turns sending off |

The system side is one variable: `WEBHOOK_URL` on the API and worker, which compose points at `http://n8n:5678/webhook/aca-events`.
Events are `item.ready_for_review`, `item.approved`, `item.failed`, `item.published`, and `batch.completed`.
Each delivery is retried on its own queue, so a slow or down n8n never blocks the pipeline ([ADR 008](../docs/adr/008-api-first-n8n-optional.md)).

## Editing

Change a workflow in the n8n editor, then export it over the file in `workflows/` (keep the `id`), or edit the JSON and restart the container.
