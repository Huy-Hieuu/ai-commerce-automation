import { schema } from '@aca/db';
import { sql } from 'drizzle-orm';
import { saveProducts } from '../commands/save-products.ts';
import type { ApiDeps } from '../deps.ts';
import { DEMO_BRANDS, DEMO_CAMPAIGNS, DEMO_CHANNELS, DEMO_PRODUCTS } from './catalog.ts';
import { seedHistory } from './history.ts';
import { seedMedia } from './media.ts';

/**
 * Seeds demo data into an empty database: brands, channels, campaigns, products, generated
 * media with licences, and three weeks of history. Does nothing when brands already exist.
 */
export async function seedIfEmpty(deps: ApiDeps, log: (message: string) => void): Promise<boolean> {
  const [row] = await deps.db.select({ n: sql<number>`count(*)::int` }).from(schema.brands);
  if ((row?.n ?? 0) > 0) return false;

  log('Seeding demo catalog');
  const brands = await deps.db
    .insert(schema.brands)
    .values([...DEMO_BRANDS])
    .returning();
  await deps.db.insert(schema.channels).values([...DEMO_CHANNELS]);
  const brandId = new Map(brands.map((brand) => [brand.slug, brand.id]));
  await deps.db
    .insert(schema.campaigns)
    .values(
      DEMO_CAMPAIGNS.map((c) => ({ brandId: brandId.get(c.brand)!, name: c.name, objective: c.objective })),
    );
  const products = await saveProducts(
    deps,
    DEMO_PRODUCTS.map(({ art: _art, ...product }) => product),
    'seed',
    'demo-seed',
  );

  log('Generating demo media (product shots, music beds)');
  await seedMedia(deps.db, deps.storage, products, DEMO_PRODUCTS);

  log('Backfilling three weeks of history');
  const items = await seedHistory(deps.db);
  log(`Seed complete: ${products.length} products, ${items} historical items`);
  return true;
}
