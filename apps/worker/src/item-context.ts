import { CHANNEL_RULES } from '@aca/core';
import { type ContentItem, schema } from '@aca/db';
import { eq, inArray } from 'drizzle-orm';
import type { Deps } from './context.ts';

/** Loads the product, brand and channel an item belongs to. */
export async function loadItemContext(deps: Deps, item: ContentItem) {
  const [row] = await deps.db
    .select({ product: schema.products, brand: schema.brands, channel: schema.channels })
    .from(schema.products)
    .innerJoin(schema.brands, eq(schema.brands.id, schema.products.brandId))
    .innerJoin(schema.channels, eq(schema.channels.id, item.channelId))
    .where(eq(schema.products.id, item.productId));
  if (!row) throw new Error(`Item ${item.id} references a missing product or channel`);
  return { ...row, rules: CHANNEL_RULES[row.channel.kind] };
}

export async function loadMedia(deps: Deps, ids: readonly string[]) {
  if (ids.length === 0) return [];
  const rows = await deps.db
    .select()
    .from(schema.mediaAssets)
    .where(inArray(schema.mediaAssets.id, [...ids]));
  const byId = new Map(rows.map((row) => [row.id, row]));
  return ids.map((id) => {
    const media = byId.get(id);
    if (!media) throw new Error(`Media ${id} not found`);
    return media;
  });
}

export function itemKey(item: ContentItem, file: string): string {
  return `items/${item.id}/r${item.run}/${file}`;
}

export function brandHandle(slug: string): string {
  return `@${slug.replace(/-/g, '.')}`;
}
