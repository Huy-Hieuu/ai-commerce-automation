import { describe, expect, it } from 'vitest';
import { burnArgs, composeArgs } from './compose.ts';
import { buildTimeline, captionWindows } from './timeline.ts';

const lines = [
  { kind: 'hook' as const, text: 'Hook', speechSec: 2.5 },
  { kind: 'beat' as const, text: 'Beat', speechSec: 0.8 },
  { kind: 'cta' as const, text: 'Tap', speechSec: 1.9 },
];

describe('buildTimeline', () => {
  it('lays segments end to end with no gaps or overlaps', () => {
    const timeline = buildTimeline(lines);
    expect(timeline.segments.map((s) => [s.startSec, s.endSec])).toEqual([
      [0, 2.95],
      [2.95, 4.95],
      [4.95, 7.3],
    ]);
    expect(timeline.totalSec).toBe(7.3);
  });

  it('feeds every frame but the first for the incoming transition', () => {
    const timeline = buildTimeline(lines, { transitionSec: 0.5 });
    const extra = timeline.segments.map((s) => s.inputSec - (s.endSec - s.startSec));
    for (const [i, value] of [0, 0.5, 0.5].entries()) expect(extra[i]).toBeCloseTo(value);
  });
});

describe('captionWindows', () => {
  it('ends captions before the cross-fade into the next frame', () => {
    const windows = captionWindows(buildTimeline(lines).segments);
    expect(windows.map((s) => [s.startSec, s.endSec])).toEqual([
      [0, 2.6],
      [2.95, 4.6],
      [4.95, 7.3],
    ]);
  });
});

describe('composeArgs', () => {
  it('chains cross-fades at segment starts and mixes every voice plus music', () => {
    const timeline = buildTimeline(lines);
    const args = composeArgs({
      timeline,
      frames: ['f0.png', 'f1.png', 'f2.png'],
      voices: ['v0.wav', 'v1.wav', 'v2.wav'],
      music: 'm.m4a',
      transition: 'fade',
      zoom: 0.05,
      output: 'out.mp4',
    });
    const graph = args[args.indexOf('-filter_complex') + 1]!;
    expect(graph).toContain('xfade=transition=fade:duration=0.35:offset=2.600[x1]');
    expect(graph).toContain('offset=4.600[vout]');
    expect(graph).toContain('amix=inputs=4');
    expect(args.at(-1)).toBe('out.mp4');
  });

  it('refuses misaligned inputs', () => {
    expect(() =>
      composeArgs({
        timeline: buildTimeline(lines),
        frames: ['a'],
        voices: [],
        music: null,
        transition: 'fade',
        zoom: 0,
        output: 'o',
      }),
    ).toThrow();
  });
});

describe('burnArgs', () => {
  it('stream-copies when there is nothing to burn', () => {
    expect(burnArgs({ draft: 'd.mp4', overlays: [], output: 'o.mp4' })).toContain('copy');
  });

  it('enables each overlay only during its cue', () => {
    const args = burnArgs({
      draft: 'd.mp4',
      overlays: [{ png: 'c.png', y: 1200, startSec: 1, endSec: 2.5 }],
      output: 'o.mp4',
    });
    expect(args.join(' ')).toContain("overlay=0:1200:enable='between(t,1.000,2.500)'[vout]");
  });
});
