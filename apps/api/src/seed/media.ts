import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Licence } from '@aca/core';
import { type Db, schema } from '@aca/db';
import { generateMusic, MUSIC_MOODS, productArt, type ShotKind, svgToPng } from '@aca/render';
import type { Storage } from '@aca/storage';
import type { DemoProduct } from './catalog.ts';

const SHOT_TAGS: Record<ShotKind, string[]> = {
  hero: ['product', 'hero', 'cta'],
  detail: ['detail', 'closeup', 'texture'],
  lifestyle: ['lifestyle', 'scene'],
};

/** Generates three product shots per product and the music beds, each stored with a licence record. */
export async function seedMedia(
  db: Db,
  storage: Storage,
  products: readonly { id: string; brandId: string; sku: string; title: string }[],
  catalog: readonly DemoProduct[],
): Promise<void> {
  const brandLicence = (holder: string, sku: string): Licence => ({
    type: 'brand_supplied',
    holder,
    reference: `brand-asset-pack/${sku}`,
    channels: ['*'],
    commercialUse: true,
  });
  const brands = new Map((await db.select().from(schema.brands)).map((brand) => [brand.id, brand.name]));

  for (const product of products) {
    const spec = catalog.find((entry) => entry.sku === product.sku)!.art;
    for (const shot of ['hero', 'detail', 'lifestyle'] as const) {
      const png = svgToPng(productArt({ ...spec, seed: product.sku }, shot, 1080, 1350));
      const key = `library/products/${product.sku.toLowerCase()}/${shot}.png`;
      const bytes = await storage.put(key, png, 'image/png');
      await db
        .insert(schema.mediaAssets)
        .values({
          kind: 'image',
          role: shot === 'lifestyle' ? 'lifestyle' : 'product',
          title: `${product.title} - ${shot}`,
          brandId: product.brandId,
          productId: product.id,
          storageKey: key,
          mime: 'image/png',
          width: 1080,
          height: 1350,
          bytes,
          tags: [...SHOT_TAGS[shot], ...product.title.toLowerCase().split(/\s+/)],
          licence: brandLicence(brands.get(product.brandId) ?? 'Brand', product.sku),
        })
        .onConflictDoNothing();
    }
  }

  // Two library entries that must never be used: they show licence enforcement in the console.
  const linen = products.find((product) => product.sku === 'LUN-LIN-01');
  const dress = products.find((product) => product.sku === 'LUN-SLP-02');
  const restricted: { product: typeof linen; shot: ShotKind; title: string; licence: Licence }[] = [
    {
      product: linen,
      shot: 'lifestyle',
      title: 'Relaxed Linen Shirt - creator try-on (expired)',
      licence: {
        type: 'creator_authorised',
        holder: 'Demo creator @linen.diaries',
        reference: 'creator-agreement/2026-014',
        expiresAt: '2026-06-30',
        channels: ['tiktok_shop', 'instagram_reels'],
        commercialUse: true,
      },
    },
    {
      product: dress,
      shot: 'lifestyle',
      title: 'Satin Slip Dress - editorial (Instagram only)',
      licence: {
        type: 'licensed',
        holder: 'Demo photo studio',
        reference: 'studio-invoice/INV-2207',
        channels: ['instagram_reels'],
        commercialUse: true,
      },
    },
  ];
  for (const entry of restricted) {
    if (!entry.product) continue;
    const spec = catalog.find((item) => item.sku === entry.product!.sku)!.art;
    const png = svgToPng(
      productArt({ ...spec, seed: `${entry.product.sku}-restricted` }, entry.shot, 1080, 1350),
    );
    const key = `library/products/${entry.product.sku.toLowerCase()}/restricted-${entry.licence.type}.png`;
    const bytes = await storage.put(key, png, 'image/png');
    await db
      .insert(schema.mediaAssets)
      .values({
        kind: 'image',
        role: 'lifestyle',
        title: entry.title,
        brandId: entry.product.brandId,
        productId: entry.product.id,
        storageKey: key,
        mime: 'image/png',
        width: 1080,
        height: 1350,
        bytes,
        tags: ['lifestyle', 'creator'],
        licence: entry.licence,
      })
      .onConflictDoNothing();
  }

  const workDir = await mkdtemp(join(tmpdir(), 'aca-seed-music-'));
  try {
    for (const mood of MUSIC_MOODS) {
      const file = join(workDir, `${mood.id}.m4a`);
      await generateMusic(mood, file, 40);
      const key = `library/music/${mood.id}.m4a`;
      const bytes = await storage.put(key, await readFile(file), 'audio/mp4');
      await db
        .insert(schema.mediaAssets)
        .values({
          kind: 'audio',
          role: 'music',
          title: `${mood.title} (${mood.bpm} bpm)`,
          storageKey: key,
          mime: 'audio/mp4',
          durationSec: 40,
          bytes,
          tags: ['music', mood.id],
          licence: {
            type: 'generated',
            holder: 'ai-commerce-automation procedural music',
            reference: `packages/render/src/sample-media/music.ts#${mood.id}`,
            channels: ['*'],
            commercialUse: true,
          },
        })
        .onConflictDoNothing();
    }
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
}
