import { z } from 'zod';

/** Canonical product input every ingestion adapter (CSV, JSON, URL, API) normalises to. */
export const ProductInputSchema = z.object({
  brandSlug: z.string().min(1),
  sku: z.string().min(1).max(64),
  title: z.string().min(2).max(120),
  category: z.enum(['fashion', 'home', 'beauty', 'electronics', 'health', 'baby', 'other']),
  priceCents: z.number().int().positive(),
  compareAtCents: z.number().int().positive().nullable().optional(),
  currency: z.string().length(3).default('USD'),
  description: z.string().max(2_000).default(''),
  features: z.array(z.string().min(2).max(140)).max(12).default([]),
  claims: z
    .array(z.object({ id: z.string().regex(/^[a-z0-9-]+$/), text: z.string().min(2).max(140) }))
    .max(12)
    .default([]),
  affiliateUrl: z.string().url().nullable().optional(),
  commissionRate: z.number().min(0).max(0.9).default(0.1),
});
export type ProductInput = z.infer<typeof ProductInputSchema>;

/** Turns free-text claims into approved-claim records with stable ids. */
export function claimsFromText(texts: readonly string[]): { id: string; text: string }[] {
  return texts.map((text) => ({
    id: text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40),
    text,
  }));
}
