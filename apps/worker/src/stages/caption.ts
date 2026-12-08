import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { buildCues, toWebVtt } from '@aca/core';
import { burnCaptions, captionWindows, getTemplate } from '@aca/render';
import { itemKey } from '../item-context.ts';
import type { StageHandler } from '../stage-runner.ts';

/** Months a final video is kept before lifecycle rules move it to cold storage (cost model input). */
const RETENTION_MONTHS = 6;

/** Stage 5: timed cues from the script segments, burned in as overlays, plus a WebVTT sidecar. */
export const captionStage: StageHandler = async ({ item, deps, signal, workDir }) => {
  const template = getTemplate(item.templateId);
  const segments = item.outputs.segments ?? [];
  const cues = captionWindows(segments).flatMap((segment) =>
    buildCues([segment], item.outputs.renderer === 'hyperframes' ? 4 : template.captionWords).map((cue) => ({
      ...cue,
      kind: segment.kind,
    })),
  );
  const draft = join(workDir, 'draft.mp4');
  await writeFile(draft, await deps.storage.get(item.outputs.draftKey!));
  const final = await burnCaptions({
    workDir,
    template,
    draft,
    cues,
    signal,
    renderer: item.outputs.renderer,
  });

  const videoKey = itemKey(item, 'video.mp4');
  const captionsKey = itemKey(item, 'captions.vtt');
  const bytes = await deps.storage.put(videoKey, await readFile(final.path), 'video/mp4');
  await deps.storage.put(captionsKey, toWebVtt(cues), 'text/vtt');

  return {
    patch: {
      outputs: {
        ...item.outputs,
        videoKey,
        captionsKey,
        bytes,
        cues: cues.map(({ startSec, endSec, text }) => ({ startSec, endSec, text })),
      },
    },
    costs: [
      { usage: { kind: 'render', cpuSeconds: final.cpuSeconds }, estimated: true },
      { usage: { kind: 'storage', bytes, months: RETENTION_MONTHS }, estimated: true },
    ],
    audit: { cues: cues.length, bytes, renderer: final.renderer, wallSeconds: final.wallSeconds },
  };
};
