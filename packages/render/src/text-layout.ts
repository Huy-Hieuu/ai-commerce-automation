/**
 * Approximate text metrics for SVG layout. resvg cannot measure text for us, so widths are
 * estimated per character class and font; factors are tuned slightly wide so text never clips.
 */
import { glueAcronymNumbers } from '@aca/core';

export type FontFace = 'inter-regular' | 'inter-semibold' | 'inter-extrabold' | 'anton' | 'serif';

const FACE_FACTOR: Record<FontFace, number> = {
  'inter-regular': 1,
  'inter-semibold': 1.03,
  'inter-extrabold': 1.08,
  anton: 0.78,
  serif: 0.84,
};

function charWidth(char: string): number {
  if (char === ' ') return 0.27;
  if (/[iljtfr.,'!:;|]/.test(char)) return 0.3;
  if (/[mwMW]/.test(char)) return 0.86;
  if (/[A-Z]/.test(char)) return 0.68;
  if (/[0-9]/.test(char)) return 0.6;
  return 0.55;
}

export function textWidth(text: string, fontSize: number, face: FontFace): number {
  let units = 0;
  for (const char of text) units += charWidth(char);
  return units * fontSize * FACE_FACTOR[face];
}

/** Greedy word wrap. Words longer than a line are kept whole (the caller sizes the font to avoid that). */
export function wrapText(text: string, fontSize: number, maxWidth: number, face: FontFace): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of glueAcronymNumbers(text.split(/\s+/).filter(Boolean))) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && textWidth(candidate, fontSize, face) > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Largest font size (stepping down) at which the text fits in maxLines lines. */
export function fitText(
  text: string,
  options: { maxWidth: number; maxLines: number; maxSize: number; minSize: number; face: FontFace },
): { fontSize: number; lines: string[] } {
  for (let size = options.maxSize; size >= options.minSize; size -= 4) {
    const lines = wrapText(text, size, options.maxWidth, options.face);
    const widest = Math.max(...lines.map((l) => textWidth(l, size, options.face)));
    if (lines.length <= options.maxLines && widest <= options.maxWidth) return { fontSize: size, lines };
  }
  return {
    fontSize: options.minSize,
    lines: wrapText(text, options.minSize, options.maxWidth, options.face),
  };
}

export function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** Renders pre-wrapped lines as <tspan>s. `anchor` follows SVG text-anchor. */
export function textBlock(
  lines: readonly string[],
  options: {
    x: number;
    y: number;
    fontSize: number;
    lineHeight: number;
    family: string;
    weight?: number;
    fill: string;
    anchor?: 'start' | 'middle' | 'end';
    italic?: boolean;
    letterSpacing?: number;
    extra?: string;
  },
): string {
  const spans = lines
    .map(
      (line, i) =>
        `<tspan x="${options.x}" dy="${i === 0 ? 0 : options.lineHeight}">${escapeXml(line)}</tspan>`,
    )
    .join('');
  return `<text x="${options.x}" y="${options.y}" font-family="${options.family}" font-size="${options.fontSize}" font-weight="${options.weight ?? 400}"${options.italic ? ' font-style="italic"' : ''} fill="${options.fill}" text-anchor="${options.anchor ?? 'start'}"${options.letterSpacing ? ` letter-spacing="${options.letterSpacing}"` : ''} ${options.extra ?? ''}>${spans}</text>`;
}
