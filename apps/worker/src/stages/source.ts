import { licenceProblems, scriptLines, unitHash } from '@aca/core';
import { type CostRecord, schema } from '@aca/db';
import { and, eq, isNull, or } from 'drizzle-orm';
import { PermanentError } from '../errors.ts';
import { loadItemContext } from '../item-context.ts';
import type { StageHandler } from '../stage-runner.ts';

/**
 * Stage 2: picks licensed library media for every line of the script. A vision model ranks
 * candidates per shot; when a product has too few images, a background is generated and
 * stored in the library with its provenance as the licence.
 */
export const sourceStage: StageHandler = async ({ item, deps, signal }) => {
  const { product, brand, channel } = await loadItemContext(deps, item);
  const script = item.script!;
  const now = new Date();
  const usable = <T extends { licence: Parameters<typeof licenceProblems>[0] }>(rows: T[]) =>
    rows.filter((row) => licenceProblems(row.licence, channel.kind, now).length === 0);

  const images = usable(
    await deps.db
      .select()
      .from(schema.mediaAssets)
      .where(and(eq(schema.mediaAssets.kind, 'image'), eq(schema.mediaAssets.productId, product.id))),
  );
  const costs: CostRecord[] = [];

  if (images.length < 2) {
    const generated = await deps.providers.image.generate(
      `${product.title}, soft studio backdrop, lifestyle`,
      {
        width: 1080,
        height: 1920,
        seed: product.id,
        signal,
      },
    );
    const key = `library/generated/${product.id}.png`;
    const bytes = await deps.storage.put(key, generated.png, 'image/png');
    const [inserted] = await deps.db
      .insert(schema.mediaAssets)
      .values({
        kind: 'image',
        role: 'lifestyle',
        title: `${product.title} generated background`,
        brandId: brand.id,
        productId: product.id,
        storageKey: key,
        mime: 'image/png',
        width: 1080,
        height: 1920,
        bytes,
        tags: ['lifestyle', 'generated'],
        licence: {
          type: 'generated',
          holder: `${generated.provenance.provider}/${generated.provenance.model}`,
          reference: generated.provenance.runId,
          channels: ['*'],
          commercialUse: true,
        },
      })
      .onConflictDoNothing()
      .returning();
    // Variants of a new product source in parallel; the one that loses the insert reuses the winner's row.
    const asset =
      inserted ??
      (await deps.db.select().from(schema.mediaAssets).where(eq(schema.mediaAssets.storageKey, key)))[0];
    if (asset) images.push(asset);
    costs.push({ usage: { kind: 'image', images: 1 }, estimated: generated.usage.estimated });
  }
  if (images.length === 0) throw new PermanentError('No licensed images for this product and channel');

  const visuals = ['lifestyle', ...script.beats.map((beat) => beat.visual), 'product'];
  if (visuals.length !== scriptLines(script).length)
    throw new Error('Visual plan does not match script lines');

  const candidates = await Promise.all(
    images.map(async (image) => ({
      id: image.id,
      png: await deps.storage.get(image.storageKey),
      tags: image.tags,
    })),
  );
  const ranked = new Map<string, string[]>();
  let rankedImages = 0;
  for (const visual of new Set(visuals)) {
    const query = `${visual === 'cta' ? 'product' : visual} ${product.title}`;
    const { ranking } = await deps.providers.vision.rank(query, candidates, signal);
    ranked.set(
      visual,
      ranking.map((entry) => entry.id),
    );
    rankedImages += candidates.length;
  }
  costs.push({
    usage: { kind: 'vision', images: rankedImages },
    estimated: deps.providers.vision.name === 'fake',
  });

  // Use the best match per visual, but avoid showing the same image twice in a row.
  const shots: string[] = [];
  for (const visual of visuals) {
    const options = ranked.get(visual)!;
    const pick = options.find((id) => id !== shots.at(-1)) ?? options[0]!;
    shots.push(pick);
  }

  const music = usable(
    await deps.db
      .select()
      .from(schema.mediaAssets)
      .where(
        and(
          eq(schema.mediaAssets.role, 'music'),
          or(isNull(schema.mediaAssets.brandId), eq(schema.mediaAssets.brandId, brand.id)),
        ),
      ),
  );
  const musicId = music.length ? music[Math.floor(unitHash(item.id) * music.length)]!.id : undefined;

  return {
    patch: {
      mediaIds: [...new Set([...shots, ...(musicId ? [musicId] : [])])],
      outputs: { ...item.outputs, shots, musicId },
    },
    costs,
    audit: { shots: shots.length, generated: images.some((image) => image.licence.type === 'generated') },
  };
};
