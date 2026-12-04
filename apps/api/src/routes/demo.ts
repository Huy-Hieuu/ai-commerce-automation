import { schema } from '@aca/db';
import { and, eq, gte, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { App } from '../app-type.ts';
import type { ApiDeps } from '../deps.ts';
import { HttpError } from '../http-errors.ts';

/** Demo-mode helpers. Disabled unless DEMO_SEED=true. */
export function registerDemoRoutes(app: App, deps: ApiDeps) {
  app.post(
    '/demo/fast-forward',
    {
      schema: {
        tags: ['demo'],
        summary:
          'Demo only: move publications made in the last 24 hours back by N days and recompute synthetic metrics, so sales and settlement show up without waiting',
        body: z.object({ days: z.number().int().min(1).max(60).default(21) }),
      },
    },
    async (request) => {
      if (!deps.config.demoSeed) throw new HttpError(403, 'Demo mode is off');
      const shift = sql.raw(`interval '${request.body.days} days'`);
      const moved = await deps.db
        .update(schema.publications)
        .set({
          publishedAt: sql`${schema.publications.publishedAt} - ${shift}`,
          scheduledAt: sql`${schema.publications.scheduledAt} - ${shift}`,
        })
        .where(
          and(
            eq(schema.publications.status, 'published'),
            gte(schema.publications.publishedAt, sql`now() - interval '1 day'`),
          ),
        )
        .returning({ id: schema.publications.id });
      for (const publication of moved) await deps.queues.enqueueMetrics({ publicationId: publication.id });
      return { moved: moved.length, days: request.body.days };
    },
  );
}
