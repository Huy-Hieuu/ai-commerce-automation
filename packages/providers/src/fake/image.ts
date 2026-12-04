import { unitHash } from '@aca/core';
import { Resvg } from '@resvg/resvg-js';
import type { ImageProvider, ImageResult } from '../types.ts';

/** Procedural abstract backgrounds (soft gradients and shapes), deterministic per seed. */
export class FakeImage implements ImageProvider {
  readonly name = 'fake';

  async generate(
    prompt: string,
    options: { width: number; height: number; seed: string; palette?: readonly string[] },
  ): Promise<ImageResult> {
    const svg = abstractArt(options.width, options.height, options.seed, options.palette);
    const png = Buffer.from(new Resvg(svg).render().asPng());
    return {
      png,
      provenance: {
        provider: 'fake',
        model: 'procedural-gradients',
        runId: `fake-${options.seed}-${hashHex(prompt)}`,
      },
      usage: { estimated: true, images: 1 },
    };
  }
}

const DEFAULT_PALETTE = ['#f4e9dc', '#e8b298', '#c96f53', '#3d2c29'];

export function abstractArt(
  width: number,
  height: number,
  seed: string,
  palette: readonly string[] = DEFAULT_PALETTE,
): string {
  const r = (i: number) => unitHash(`${seed}:${i}`);
  const [a, b, c, d] = [0, 1, 2, 3].map((i) => palette[i % palette.length]!);
  const blobs = Array.from({ length: 5 }, (_, i) => {
    const cx = (r(i * 3) * width).toFixed(0);
    const cy = (r(i * 3 + 1) * height).toFixed(0);
    const radius = (width * (0.25 + r(i * 3 + 2) * 0.45)).toFixed(0);
    const fill = [b, c, d][i % 3];
    return `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="${fill}" opacity="${(0.18 + r(i + 40) * 0.3).toFixed(2)}" filter="url(#blur)"/>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>
    <filter id="blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${(width / 9).toFixed(0)}"/></filter>
  </defs>
  <rect width="100%" height="100%" fill="url(#bg)"/>${blobs}
</svg>`;
}

function hashHex(value: string): string {
  return Math.floor(unitHash(value) * 0xffffffff).toString(16);
}
