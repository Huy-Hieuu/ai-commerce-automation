import { HEIGHT, WIDTH } from './template.ts';
import type { Timeline } from './timeline.ts';

const FPS = 30;

export interface ComposeInput {
  timeline: Timeline;
  /** One PNG per segment, same order. */
  frames: readonly string[];
  /** One audio file per segment (voice-over), same order. */
  voices: readonly string[];
  music: string | null;
  transition: string;
  zoom: number;
  output: string;
}

/** Builds FFmpeg arguments for the draft render: motion, cross-fades, voice + music mix, loudness. */
export function composeArgs(input: ComposeInput): string[] {
  const { timeline, frames, voices, music } = input;
  const n = frames.length;
  if (n !== timeline.segments.length || voices.length !== n)
    throw new Error('frames, voices and timeline must align');

  const args: string[] = [];
  for (const [i, segment] of timeline.segments.entries()) {
    args.push('-loop', '1', '-framerate', String(FPS), '-t', segment.inputSec.toFixed(3), '-i', frames[i]!);
  }
  for (const voice of voices) args.push('-i', voice);
  if (music) args.push('-stream_loop', '-1', '-i', music);

  const filters: string[] = [];
  timeline.segments.forEach((segment, i) => {
    const frameCount = Math.ceil(segment.inputSec * FPS);
    // Push-in: zoom grows linearly over the frame; rendering at 2x first keeps the motion smooth.
    filters.push(
      `[${i}:v]scale=${WIDTH * 2}:${HEIGHT * 2},zoompan=z='1+${input.zoom}*on/${frameCount}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=${WIDTH}x${HEIGHT}:fps=${FPS},setsar=1,format=yuv420p[v${i}]`,
    );
  });
  let last = 'v0';
  for (let i = 1; i < n; i++) {
    const offset = timeline.segments[i]!.startSec - timeline.transitionSec;
    const label = i === n - 1 ? 'vout' : `x${i}`;
    filters.push(
      `[${last}][v${i}]xfade=transition=${input.transition}:duration=${timeline.transitionSec}:offset=${offset.toFixed(3)}[${label}]`,
    );
    last = label;
  }
  if (n === 1) filters.push('[v0]null[vout]');

  const mixInputs: string[] = [];
  timeline.segments.forEach((segment, i) => {
    const delay = Math.round((segment.startSec + 0.12) * 1000);
    filters.push(`[${n + i}:a]aresample=48000,aformat=channel_layouts=stereo,adelay=${delay}:all=1[a${i}]`);
    mixInputs.push(`[a${i}]`);
  });
  if (music) {
    const total = timeline.totalSec;
    filters.push(
      `[${2 * n}:a]aresample=48000,aformat=channel_layouts=stereo,atrim=0:${total},afade=t=in:d=0.6,afade=t=out:st=${Math.max(0, total - 1.2).toFixed(2)}:d=1.2,volume=0.55[music]`,
    );
    mixInputs.push('[music]');
  }
  filters.push(
    `${mixInputs.join('')}amix=inputs=${mixInputs.length}:normalize=0:duration=longest,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,apad,atrim=0:${timeline.totalSec}[aout]`,
  );

  args.push(
    '-filter_complex',
    filters.join(';'),
    '-map',
    '[vout]',
    '-map',
    '[aout]',
    '-t',
    timeline.totalSec.toFixed(3),
    ...ENCODE,
    input.output,
  );
  return args;
}

export interface BurnInput {
  draft: string;
  /** Caption overlay PNGs with their position and visibility window. */
  overlays: readonly { png: string; y: number; startSec: number; endSec: number }[];
  output: string;
}

/** Burns caption overlays into the draft. Audio is copied untouched. */
export function burnArgs(input: BurnInput): string[] {
  const args = ['-i', input.draft];
  for (const overlay of input.overlays) args.push('-i', overlay.png);
  if (input.overlays.length === 0) return [...args, '-map', '0:v', '-map', '0:a', '-c', 'copy', input.output];
  const filters: string[] = [];
  let last = '0:v';
  input.overlays.forEach((overlay, i) => {
    const label = i === input.overlays.length - 1 ? 'vout' : `c${i}`;
    filters.push(
      `[${last}][${i + 1}:v]overlay=0:${overlay.y}:enable='between(t,${overlay.startSec.toFixed(3)},${overlay.endSec.toFixed(3)})'[${label}]`,
    );
    last = label;
  });
  return [
    ...args,
    '-filter_complex',
    filters.join(';'),
    '-map',
    '[vout]',
    '-map',
    '0:a',
    ...ENCODE_VIDEO,
    '-c:a',
    'copy',
    input.output,
  ];
}

const ENCODE_VIDEO = [
  '-c:v',
  'libx264',
  '-preset',
  'veryfast',
  '-crf',
  '21',
  '-pix_fmt',
  'yuv420p',
  '-r',
  String(FPS),
];
const ENCODE = [...ENCODE_VIDEO, '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-movflags', '+faststart'];
