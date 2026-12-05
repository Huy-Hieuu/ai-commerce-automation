import { describe, expect, it } from 'vitest';
import { buildCues, toWebVtt, validateCues } from './captions.ts';

describe('buildCues', () => {
  it('chunks words and covers each segment exactly', () => {
    const cues = buildCues([{ text: 'one two three four five six', startSec: 1, endSec: 4 }], 3);
    expect(cues.map((c) => c.text)).toEqual(['one two three', 'four five six']);
    expect(cues[0]!.startSec).toBe(1);
    expect(cues.at(-1)!.endSec).toBe(4);
  });

  it('balances chunks instead of leaving an orphan word', () => {
    const cues = buildCues([{ text: 'Gets softer with every wash', startSec: 0, endSec: 2 }], 4);
    expect(cues.map((c) => c.text)).toEqual(['Gets softer with', 'every wash']);
  });

  it('never splits an acronym from its number', () => {
    const cues = buildCues(
      [{ text: 'Is the Daily Mineral Sunscreen SPF 50 worth $19?', startSec: 0, endSec: 4 }],
      3,
    );
    expect(cues.some((c) => c.text.includes('SPF 50'))).toBe(true);
  });

  it('produces valid cues for a typical script', () => {
    const cues = buildCues([
      { text: 'Stop scrolling, this linen shirt is unreal', startSec: 0, endSec: 3 },
      { text: 'Breathable and relaxed', startSec: 3, endSec: 5 },
    ]);
    expect(validateCues(cues, 5)).toEqual([]);
  });
});

describe('validateCues', () => {
  it('detects overlap, out of bounds, speed and length problems', () => {
    const codes = validateCues(
      [
        { startSec: 0, endSec: 2, text: 'fine' },
        { startSec: 1.5, endSec: 1.7, text: 'this one is far too long to read in a blink' },
        { startSec: 9, endSec: 12, text: '' },
      ],
      10,
    ).map((issue) => issue.code);
    expect(codes).toEqual(
      expect.arrayContaining(['overlap', 'too_short', 'too_fast', 'out_of_bounds', 'empty']),
    );
  });
});

describe('toWebVtt', () => {
  it('formats timestamps', () => {
    expect(toWebVtt([{ startSec: 61.5, endSec: 62.25, text: 'Hi' }])).toBe(
      'WEBVTT\n\n1\n00:01:01.500 --> 00:01:02.250\nHi\n',
    );
  });
});
