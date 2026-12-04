import { schema } from '@aca/db';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import type { App } from '../app-type.ts';
import { retry } from '../commands/item-actions.ts';
import type { ApiDeps } from '../deps.ts';

export function registerDeadLetterRoutes(app: App, deps: ApiDeps) {
  app.get(
    '/dead-letters',
    {
      schema: {
        tags: ['ops'],
        summary: 'Jobs that exhausted their retries',
        querystring: z.object({ open: z.coerce.boolean().default(true) }),
      },
    },
    (request) =>
      deps.db
        .select()
        .from(schema.deadLetters)
        .where(request.query.open ? isNull(schema.deadLetters.resolvedAt) : undefined)
        .orderBy(desc(schema.deadLetters.createdAt))
        .limit(500),
  );

  app.post(
    '/dead-letters/retry',
    {
      schema: {
        tags: ['ops'],
        summary: 'Retry every open dead letter, optionally only for one queue',
        body: z.object({ queue: z.string().optional(), actor: z.string().default('operator') }).default({}),
      },
    },
    async (request) => {
      const open = await deps.db
        .select({ itemId: schema.deadLetters.itemId })
        .from(schema.deadLetters)
        .where(
          and(
            isNull(schema.deadLetters.resolvedAt),
            request.body.queue ? eq(schema.deadLetters.queue, request.body.queue) : undefined,
          ),
        );
      const itemIds = [...new Set(open.map((row) => row.itemId).filter((id): id is string => Boolean(id)))];
      const results = [];
      for (const id of itemIds) {
        try {
          await retry(deps, id, request.body.actor);
          results.push({ id, ok: true });
        } catch (error) {
          results.push({ id, ok: false, error: (error as Error).message });
        }
      }
      return { retried: results.filter((r) => r.ok).length, results };
    },
  );
}
