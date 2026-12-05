import { schema } from '@aca/db';
import { inArray, sql } from 'drizzle-orm';
import type { ApiDeps } from '../deps.ts';
import { unprocessable } from '../http-errors.ts';
import type { ProductInput } from '../ingest/product-input.ts';

/** Upserts products by SKU. Facts default to features + claims, so their numbers back scripts. */
export async function saveProducts(
  deps: ApiDeps,
  inputs: readonly ProductInput[],
  source: 'seed' | 'csv' | 'json' | 'url' | 'api',
  sourceRef?: string,
) {
  if (inputs.length === 0) return [];
  const slugs = [...new Set(inputs.map((input) => input.brandSlug))];
  const brands = await deps.db.select().from(schema.brands).where(inArray(schema.brands.slug, slugs));
  const brandId = new Map(brands.map((brand) => [brand.slug, brand.id]));
  const missing = slugs.filter((slug) => !brandId.has(slug));
  if (missing.length) throw unprocessable(`Unknown brand: ${missing.join(', ')}`);

  return deps.db
    .insert(schema.products)
    .values(
      inputs.map((input) => ({
        brandId: brandId.get(input.brandSlug)!,
        sku: input.sku,
        title: input.title,
        category: input.category,
        priceCents: input.priceCents,
        compareAtCents: input.compareAtCents ?? null,
        currency: input.currency,
        description: input.description,
        features: input.features,
        claims: input.claims,
        facts: [...new Set([...input.features, ...input.claims.map((claim) => claim.text)])],
        affiliateUrl: input.affiliateUrl ?? null,
        commissionRate: input.commissionRate,
        source,
        sourceRef: sourceRef ?? null,
      })),
    )
    .onConflictDoUpdate({
      target: schema.products.sku,
      set: {
        title: sql`excluded.title`,
        category: sql`excluded.category`,
        priceCents: sql`excluded.price_cents`,
        compareAtCents: sql`excluded.compare_at_cents`,
        description: sql`excluded.description`,
        features: sql`excluded.features`,
        claims: sql`excluded.claims`,
        facts: sql`excluded.facts`,
        affiliateUrl: sql`excluded.affiliate_url`,
        commissionRate: sql`excluded.commission_rate`,
      },
    })
    .returning();
}
