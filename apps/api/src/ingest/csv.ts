import { parse } from 'csv-parse/sync';
import { claimsFromText, type ProductInput, ProductInputSchema } from './product-input.ts';

/**
 * CSV columns: brand, sku, title, category, price, compare_at, currency, description,
 * features (pipe-separated), claims (pipe-separated), affiliate_url, commission_rate.
 * Prices are decimal amounts ("39.00"). Returns valid rows and per-row errors.
 */
export function parseProductCsv(text: string): {
  products: ProductInput[];
  errors: { row: number; error: string }[];
} {
  const records = parse(text, { columns: true, skip_empty_lines: true, trim: true }) as Record<
    string,
    string
  >[];
  const products: ProductInput[] = [];
  const errors: { row: number; error: string }[] = [];
  records.forEach((record, index) => {
    const list = (value: string | undefined) =>
      value
        ? value
            .split('|')
            .map((part) => part.trim())
            .filter(Boolean)
        : [];
    const cents = (value: string | undefined) => (value ? Math.round(Number(value) * 100) : null);
    const result = ProductInputSchema.safeParse({
      brandSlug: record.brand,
      sku: record.sku,
      title: record.title,
      category: record.category,
      priceCents: cents(record.price),
      compareAtCents: cents(record.compare_at),
      currency: record.currency || 'USD',
      description: record.description ?? '',
      features: list(record.features),
      claims: claimsFromText(list(record.claims)),
      affiliateUrl: record.affiliate_url || null,
      commissionRate: record.commission_rate ? Number(record.commission_rate) : undefined,
    });
    if (result.success) products.push(result.data);
    else
      errors.push({
        row: index + 2,
        error: result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
      });
  });
  return { products, errors };
}
