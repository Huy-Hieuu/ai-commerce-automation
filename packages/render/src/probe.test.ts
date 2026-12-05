import { describe, expect, it } from 'vitest';
import { parseBlackSeconds, parseLoudness, parseRate, parseTruePeak } from './probe.ts';

const EBUR128 = `[Parsed_ebur128_1 @ 0x1] Summary:

  Integrated loudness:
    I:         -14.1 LUFS
    Threshold: -24.3 LUFS

  Loudness range:
    LRA:         3.2 LU

  True peak:
    Peak:       -1.6 dBFS`;

describe('probe parsers', () => {
  it('reads loudness and true peak from the summary', () => {
    expect(parseLoudness(EBUR128)).toBe(-14.1);
    expect(parseTruePeak(EBUR128)).toBe(-1.6);
  });

  it('handles silence', () => {
    expect(parseLoudness('Summary:\n I: -inf LUFS')).toBe(Number.NEGATIVE_INFINITY);
  });

  it('sums black segments and parses frame rates', () => {
    expect(parseBlackSeconds('black_start:0 black_end:0.5 black_duration:0.5\nblack_duration:0.25')).toBe(
      0.75,
    );
    expect(parseRate('30000/1001')).toBeCloseTo(29.97, 2);
    expect(parseRate('30/1')).toBe(30);
  });
});
