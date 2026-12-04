import { z } from 'zod';
import { profitability, stageHealth, summary, throughput } from '../analytics/queries.ts';
import type { App } from '../app-type.ts';
import type { ApiDeps } from '../deps.ts';

export function registerAnalyticsRoutes(app: App, deps: ApiDeps) {
  app.get(
    '/analytics/summary',
    {
      schema: {
        tags: ['analytics'],
        summary: 'Totals: items by state, cost per approved asset, failure rates, revenue, profit',
      },
    },
    () => summary(deps.db),
  );

  app.get(
    '/analytics/throughput',
    {
      schema: {
        tags: ['analytics'],
        querystring: z.object({ days: z.coerce.number().int().min(1).max(90).default(21) }),
      },
    },
    (request) => throughput(deps.db, request.query.days),
  );

  app.get(
    '/analytics/stages',
    { schema: { tags: ['analytics'], summary: 'Attempts, failure rate and latency per stage' } },
    () => stageHealth(deps.db),
  );

  app.get(
    '/analytics/profitability',
    {
      schema: {
        tags: ['analytics'],
        summary: 'Cost, settled commission and profit grouped by product, template, campaign or brand',
        querystring: z.object({
          by: z.enum(['product', 'template', 'campaign', 'brand']).default('product'),
        }),
      },
    },
    (request) => profitability(deps.db, request.query.by),
  );
}
