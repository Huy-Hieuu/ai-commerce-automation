import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { discountText, formatPrice, scriptLines } from '@aca/core';
import type { TtsResult } from '@aca/providers';
import { buildTimeline, type FrameContext, getTemplate, pngDataUri, renderDraft } from '@aca/render';
import { brandHandle, itemKey, loadItemContext, loadMedia } from '../item-context.ts';
import type { StageHandler } from '../stage-runner.ts';

/** Stage 4: local product scenes, voice-over and music into a draft video. */
export const renderStage: StageHandler = async ({ item, deps, signal, workDir }) => {
  const { product, brand } = await loadItemContext(deps, item);
  const script = item.script!;
  const template = getTemplate(item.templateId);
  const lines = scriptLines(script);
  const shots = await loadMedia(deps, item.outputs.shots ?? []);
  const images = new Map<string, string>();
  for (const shot of shots) {
    if (!images.has(shot.id)) images.set(shot.id, pngDataUri(await deps.storage.get(shot.storageKey)));
  }

  let music: string | null = null;
  if (item.outputs.musicId) {
    const [track] = await loadMedia(deps, [item.outputs.musicId]);
    music = join(workDir, 'music.m4a');
    await writeFile(music, await deps.storage.get(track!.storageKey));
  }

  const price = formatPrice(product.priceCents, product.currency);
  const discount = discountText(product.priceCents, product.compareAtCents);
  const frames: FrameContext[] = lines.map((text, i) => {
    const kind = i === 0 ? 'hook' : i === lines.length - 1 ? 'cta' : 'beat';
    return {
      kind,
      index: kind === 'beat' ? i - 1 : 0,
      beatCount: script.beats.length,
      text,
      visual: kind === 'beat' ? script.beats[i - 1]!.visual : kind === 'hook' ? 'lifestyle' : 'product',
      image: images.get(shots[i]!.id)!,
      brand: { name: brand.name, accent: brand.accentColor, handle: brandHandle(brand.slug) },
      product: { title: product.title, price, discount },
      angle: script.angle,
    };
  });

  const voices: TtsResult[] = [];
  for (const line of lines) voices.push(await deps.providers.tts.synthesize(line, { signal }));
  const timeline = buildTimeline(
    lines.map((text, i) => ({ kind: frames[i]!.kind, text, speechSec: voices[i]!.durationSec })),
    { minSec: 3 },
  );
  const draft = await renderDraft({ workDir, template, timeline, frames, voices, music, signal });

  const draftKey = itemKey(item, 'draft.mp4');
  const thumbnailKey = itemKey(item, 'thumbnail.png');
  await deps.storage.put(draftKey, await readFile(draft.path), 'video/mp4');
  await deps.storage.put(thumbnailKey, await readFile(draft.framePaths[0]!), 'image/png');

  const characters = voices.reduce((sum, voice) => sum + voice.usage.characters, 0);
  return {
    patch: {
      durationSec: timeline.totalSec,
      outputs: {
        ...item.outputs,
        draftKey,
        renderer: draft.renderer,
        thumbnailKey,
        segments: timeline.segments.map(({ kind, text, startSec, endSec }) => ({
          kind,
          text,
          startSec,
          endSec,
        })),
      },
    },
    costs: [
      { usage: { kind: 'tts', characters }, estimated: voices.some((voice) => voice.usage.estimated) },
      { usage: { kind: 'render', cpuSeconds: draft.cpuSeconds }, estimated: true },
    ],
    audit: {
      durationSec: timeline.totalSec,
      template: template.id,
      renderer: draft.renderer,
      wallSeconds: draft.wallSeconds,
    },
  };
};
