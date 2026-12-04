import { describe, expect, it } from 'vitest';
import { CHANNEL_RULES } from './channel-rules.ts';
import { evaluateQc, type MediaMeasurements } from './qc-rules.ts';

const goodMedia: MediaMeasurements = {
  durationSec: 18,
  width: 1080,
  height: 1920,
  fps: 30,
  hasAudio: true,
  integratedLufs: -14,
  truePeakDb: -1.5,
  blackRatio: 0,
};
const cues = [
  { startSec: 0, endSec: 1.5, text: 'Meet the linen shirt' },
  { startSec: 1.5, endSec: 3, text: 'you will live in' },
];
const channel = CHANNEL_RULES.tiktok_shop;

const statusOf = (report: ReturnType<typeof evaluateQc>, id: string) =>
  report.checks.find((c) => c.id === id)?.status;

describe('evaluateQc', () => {
  it('passes a well-formed asset', () => {
    const report = evaluateQc({ media: goodMedia, cues, texts: ['Breathable linen. #ad'], channel });
    expect(report.passed).toBe(true);
    expect(report.checks.every((c) => c.status === 'pass')).toBe(true);
  });

  it('fails wrong resolution, duration and missing audio', () => {
    const report = evaluateQc({
      media: { ...goodMedia, width: 720, durationSec: 4, hasAudio: false, integratedLufs: null },
      cues,
      texts: [],
      channel,
    });
    expect(report.passed).toBe(false);
    expect(statusOf(report, 'resolution')).toBe('fail');
    expect(statusOf(report, 'duration')).toBe('fail');
    expect(statusOf(report, 'audio_level')).toBe('fail');
  });

  it('warns on slightly quiet audio and fails on silence', () => {
    expect(
      statusOf(
        evaluateQc({ media: { ...goodMedia, integratedLufs: -22 }, cues, texts: [], channel }),
        'audio_level',
      ),
    ).toBe('warn');
    expect(
      statusOf(
        evaluateQc({ media: { ...goodMedia, integratedLufs: -40 }, cues, texts: [], channel }),
        'audio_level',
      ),
    ).toBe('fail');
  });

  it('fails banned claims and missing captions', () => {
    const report = evaluateQc({ media: goodMedia, cues: [], texts: ['Guaranteed results'], channel });
    expect(statusOf(report, 'banned_claims')).toBe('fail');
    expect(statusOf(report, 'caption_timing')).toBe('fail');
  });
});
