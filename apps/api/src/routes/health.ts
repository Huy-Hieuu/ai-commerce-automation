import { sql } from 'drizzle-orm';
import type { App } from '../app-type.ts';
import type { ApiDeps } from '../deps.ts';

export function registerHealthRoutes(app: App, deps: ApiDeps) {
  app.get('/health', { schema: { tags: ['ops'], summary: 'Liveness and dependency check' } }, async () => {
    await deps.db.execute(sql`select 1`);
    return { status: 'ok', time: new Date().toISOString() };
  });

  app.get('/health/queues', { schema: { tags: ['ops'], summary: 'Job counts per queue' } }, async () =>
    deps.queues.counts(),
  );
}
