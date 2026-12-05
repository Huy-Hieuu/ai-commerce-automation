import { CHANNEL_RULES, planCapacity, STAGE_LABELS, STAGE_POLICIES, TEMPLATES } from '@aca/core';
import { schema } from '@aca/db';
import { asc } from 'drizzle-orm';
import { z } from 'zod';
import type { App } from '../app-type.ts';
import type { ApiDeps } from '../deps.ts';

/** Reference data: brands, channels, campaigns, templates, pipeline config, capacity planner. */
export function registerCatalogRoutes(app: App, deps: ApiDeps) {
  app.get('/brands', { schema: { tags: ['catalog'] } }, () =>
    deps.db.select().from(schema.brands).orderBy(asc(schema.brands.name)),
  );

  app.get('/channels', { schema: { tags: ['catalog'] } }, async () => {
    const channels = await deps.db.select().from(schema.channels).orderBy(asc(schema.channels.name));
    return channels.map((channel) => ({ ...channel, rules: CHANNEL_RULES[channel.kind] }));
  });

  app.get('/campaigns', { schema: { tags: ['catalog'] } }, () =>
    deps.db.select().from(schema.campaigns).orderBy(asc(schema.campaigns.name)),
  );

  app.get('/templates', { schema: { tags: ['catalog'] } }, () => TEMPLATES);

  app.get(
    '/pipeline',
    { schema: { tags: ['catalog'], summary: 'Stages with retry, timeout and concurrency policy' } },
    () =>
      Object.entries(STAGE_LABELS).map(([stage, label]) => ({
        stage,
        label,
        policy: STAGE_POLICIES[stage as keyof typeof STAGE_LABELS],
      })),
  );

  app.get(
    '/capacity/plan',
    {
      schema: {
        tags: ['planning'],
        summary: 'Capacity and cost plan for a target number of approved assets per day (estimates)',
        querystring: z.object({ approvedPerDay: z.coerce.number().int().min(1).max(1_000_000) }),
      },
    },
    (request) => planCapacity(request.query.approvedPerDay),
  );
}
