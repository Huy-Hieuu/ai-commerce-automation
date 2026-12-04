import { schema } from '@aca/db';
import { asc, desc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { App } from '../app-type.ts';
import { saveProducts } from '../commands/save-products.ts';
import type { ApiDeps } from '../deps.ts';
import { notFound, unprocessable } from '../http-errors.ts';
import { parseProductCsv } from '../ingest/csv.ts';
import { ProductInputSchema } from '../ingest/product-input.ts';
import { fetchProductPage, parseProductPage } from '../ingest/url.ts';

export function registerProductRoutes(app: App, deps: ApiDeps) {
  app.get('/products', { schema: { tags: ['products'] } }, async () => {
    const products = await deps.db
      .select({
        product: schema.products,
        brand: { name: schema.brands.name, slug: schema.brands.slug, accentColor: schema.brands.accentColor },
        heroKey: sql<
          string | null
        >`(select storage_key from media_assets m where m.product_id = ${schema.products.id} and m.kind = 'image' order by m.created_at limit 1)`,
        items: sql<number>`(select count(*)::int from content_items i where i.product_id = ${schema.products.id})`,
        published: sql<number>`(select count(*)::int from content_items i where i.product_id = ${schema.products.id} and i.state = 'published')`,
      })
      .from(schema.products)
      .innerJoin(schema.brands, eq(schema.brands.id, schema.products.brandId))
      .orderBy(asc(schema.brands.name), asc(schema.products.title));
    return products.map(({ product, ...rest }) => ({ ...product, ...rest }));
  });

  app.get(
    '/products/:id',
    { schema: { tags: ['products'], params: z.object({ id: z.string().uuid() }) } },
    async (request) => {
      const [product] = await deps.db
        .select()
        .from(schema.products)
        .where(eq(schema.products.id, request.params.id));
      if (!product) throw notFound('Product');
      const media = await deps.db
        .select()
        .from(schema.mediaAssets)
        .where(eq(schema.mediaAssets.productId, product.id))
        .orderBy(desc(schema.mediaAssets.createdAt));
      return { ...product, media };
    },
  );

  app.post(
    '/products',
    {
      schema: {
        tags: ['products'],
        summary: 'Create or update products (JSON adapter)',
        body: z.union([ProductInputSchema, z.array(ProductInputSchema).max(500)]),
      },
    },
    async (request, reply) => {
      const inputs = Array.isArray(request.body) ? request.body : [request.body];
      const saved = await saveProducts(deps, inputs, 'json');
      return reply.code(201).send(saved);
    },
  );

  app.post(
    '/products/import/csv',
    {
      schema: {
        tags: ['products'],
        summary: 'Import products from CSV text (CSV adapter)',
        body: z.object({ csv: z.string().min(1).max(5_000_000) }),
      },
    },
    async (request) => {
      const { products, errors } = parseProductCsv(request.body.csv);
      const saved = await saveProducts(deps, products, 'csv');
      return { imported: saved.length, errors };
    },
  );

  app.post(
    '/products/import/url',
    {
      schema: {
        tags: ['products'],
        summary: 'Import a product from its page (schema.org JSON-LD or OpenGraph)',
        body: z.object({
          url: z.string().url(),
          brandSlug: z.string(),
          category: ProductInputSchema.shape.category,
          /** Optional page HTML, for pages the server cannot reach (or for tests). */
          html: z.string().max(2_000_000).optional(),
        }),
      },
    },
    async (request, reply) => {
      const { url, brandSlug, category, html } = request.body;
      let product: ReturnType<typeof parseProductPage>;
      try {
        product = parseProductPage(html ?? (await fetchProductPage(url)), url, { brandSlug, category });
      } catch (error) {
        throw unprocessable(`Could not read a product from ${url}: ${(error as Error).message}`);
      }
      const [saved] = await saveProducts(deps, [product], 'url', url);
      return reply.code(201).send(saved);
    },
  );
}
