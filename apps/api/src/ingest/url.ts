import { claimsFromText, type ProductInput, ProductInputSchema } from './product-input.ts';

interface JsonLdProduct {
  '@type'?: string | string[];
  name?: string;
  sku?: string;
  description?: string;
  category?: string;
  offers?:
    | { price?: string | number; priceCurrency?: string }
    | { price?: string | number; priceCurrency?: string }[];
}

/**
 * Extracts a product from a product page: schema.org JSON-LD first, OpenGraph as a fallback.
 * Features and claims are not trusted from the page; they start empty and an operator approves them.
 */
export function parseProductPage(
  html: string,
  url: string,
  defaults: { brandSlug: string; category: ProductInput['category'] },
): ProductInput {
  const product = findJsonLdProduct(html);
  const og = (property: string) =>
    html.match(new RegExp(`<meta[^>]+property=["']${property}["'][^>]+content=["']([^"']+)["']`, 'i'))?.[1];
  const offer = Array.isArray(product?.offers) ? product?.offers[0] : product?.offers;
  const price = Number(offer?.price ?? og('product:price:amount'));
  const title = product?.name ?? og('og:title');
  const description = product?.description ?? og('og:description') ?? '';
  return ProductInputSchema.parse({
    brandSlug: defaults.brandSlug,
    sku: product?.sku ?? `url-${hash(url)}`,
    title,
    category: defaults.category,
    priceCents: Math.round(price * 100),
    currency: offer?.priceCurrency ?? og('product:price:currency') ?? 'USD',
    description: description.slice(0, 2_000),
    features: [],
    claims: claimsFromText([]),
    affiliateUrl: url,
  });
}

export async function fetchProductPage(url: string): Promise<string> {
  const parsed = new URL(url);
  if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('Only http(s) URLs are supported');
  const response = await fetch(parsed, { signal: AbortSignal.timeout(10_000), redirect: 'follow' });
  if (!response.ok) throw new Error(`Fetching ${url} returned ${response.status}`);
  return (await response.text()).slice(0, 2_000_000);
}

function findJsonLdProduct(html: string): JsonLdProduct | undefined {
  for (const match of html.matchAll(
    /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
  )) {
    try {
      const data = JSON.parse(match[1]!) as unknown;
      const nodes = (Array.isArray(data) ? data : [data]).flatMap((node) =>
        node && typeof node === 'object' && '@graph' in node
          ? (node as { '@graph': unknown[] })['@graph']
          : [node],
      ) as JsonLdProduct[];
      const product = nodes.find((node) => [node['@type']].flat().includes('Product'));
      if (product) return product;
    } catch {
      // Ignore malformed blocks; pages often carry several.
    }
  }
  return undefined;
}

function hash(value: string): string {
  let h = 0;
  for (const char of value) h = (h * 31 + char.charCodeAt(0)) | 0;
  return Math.abs(h).toString(36);
}
