import { describe, expect, it } from 'vitest';
import { escapeXml, fitText, textWidth, wrapText } from './text-layout.ts';

describe('text layout', () => {
  it('wraps to the width', () => {
    const lines = wrapText(
      'Breathable European linen that gets softer with every wash',
      64,
      800,
      'inter-semibold',
    );
    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) expect(textWidth(line, 64, 'inter-semibold')).toBeLessThanOrEqual(800);
  });

  it('shrinks the font to fit a line budget', () => {
    const fit = fitText('Is the relaxed linen shirt worth $39?', {
      maxWidth: 900,
      maxLines: 2,
      maxSize: 140,
      minSize: 60,
      face: 'serif',
    });
    expect(fit.lines.length).toBeLessThanOrEqual(2);
    expect(fit.fontSize).toBeLessThan(140);
  });

  it('escapes markup', () => {
    expect(escapeXml(`Tom & Jerry's <bag>`)).toBe('Tom &amp; Jerry&apos;s &lt;bag&gt;');
  });
});
