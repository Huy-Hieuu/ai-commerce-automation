import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { burnArgs, composeArgs } from './compose.ts';
import { ffmpeg, RENDER_THREADS } from './ffmpeg.ts';
import { renderHyperframesCaptions, renderHyperframesDraft } from './hyperframes.ts';
import { svgToPng } from './rasterize.ts';
import type { FrameContext, FrameKind, Template } from './template.ts';
import type { Timeline } from './timeline.ts';

export interface RenderedFile {
  path: string;
  /** Estimated vCPU-seconds (wall time x threads), for the cost ledger. */
  cpuSeconds: number;
  wallSeconds: number;
  renderer: Renderer;
}

export type Renderer = 'hyperframes' | 'svg';

export function selectedRenderer(value = process.env.VIDEO_RENDERER ?? 'hyperframes'): Renderer {
  if (value === 'hyperframes' || value === 'svg') return value;
  throw new Error(`Unknown VIDEO_RENDERER: ${value}`);
}

/** Composes still frames, voice-over and music into the draft video. */
export async function renderDraft(input: {
  workDir: string;
  template: Template;
  timeline: Timeline;
  frames: readonly FrameContext[];
  voices: readonly { audio: Buffer; format: 'wav' | 'mp3' }[];
  music: string | null;
  signal?: AbortSignal;
}): Promise<RenderedFile & { framePaths: string[] }> {
  if (selectedRenderer() === 'hyperframes') return renderHyperframesDraft(input);
  const started = performance.now();
  const framePaths: string[] = [];
  const voicePaths: string[] = [];
  for (const [i, frame] of input.frames.entries()) {
    const framePath = join(input.workDir, `frame-${i}.png`);
    await writeFile(framePath, svgToPng(input.template.frame(frame)));
    framePaths.push(framePath);
    const voice = input.voices[i]!;
    const voicePath = join(input.workDir, `voice-${i}.${voice.format}`);
    await writeFile(voicePath, voice.audio);
    voicePaths.push(voicePath);
  }
  const output = join(input.workDir, 'draft.mp4');
  await ffmpeg(
    composeArgs({
      timeline: input.timeline,
      frames: framePaths,
      voices: voicePaths,
      music: input.music,
      transition: input.template.transition,
      zoom: input.template.zoom,
      output,
    }),
    input.signal,
  );
  const wallSeconds = (performance.now() - started) / 1000;
  return {
    path: output,
    framePaths,
    renderer: 'svg',
    wallSeconds,
    cpuSeconds: wallSeconds * RENDER_THREADS,
  };
}

/** Renders each burned-in cue as an overlay image and composites them onto the draft. */
export async function burnCaptions(input: {
  workDir: string;
  template: Template;
  draft: string;
  /** Persisted by render, so a retry never switches engines after a config change. */
  renderer?: Renderer;
  cues: readonly { startSec: number; endSec: number; text: string; kind: FrameKind }[];
  signal?: AbortSignal;
}): Promise<RenderedFile> {
  if (input.renderer === 'hyperframes') return renderHyperframesCaptions(input);
  const started = performance.now();
  const overlays = [];
  for (const [i, cue] of input.cues.entries()) {
    if (!input.template.captionsOn.includes(cue.kind)) continue;
    const overlay = input.template.caption(cue.text);
    const png = join(input.workDir, `cue-${i}.png`);
    await writeFile(png, svgToPng(overlay.svg));
    overlays.push({ png, y: overlay.y, startSec: cue.startSec, endSec: cue.endSec });
  }
  const output = join(input.workDir, 'final.mp4');
  await ffmpeg(burnArgs({ draft: input.draft, overlays, output }), input.signal);
  const wallSeconds = (performance.now() - started) / 1000;
  return {
    path: output,
    renderer: 'svg',
    wallSeconds,
    cpuSeconds: wallSeconds * RENDER_THREADS,
  };
}
