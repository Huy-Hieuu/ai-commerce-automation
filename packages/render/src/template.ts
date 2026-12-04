import type { BeatVisual, TemplateId } from '@aca/core';

export const WIDTH = 1080;
export const HEIGHT = 1920;

export type FrameKind = 'hook' | 'beat' | 'cta';

export interface FrameContext {
  kind: FrameKind;
  /** Beat index among beats (0-based); 0 for hook and cta frames. */
  index: number;
  beatCount: number;
  /** The spoken line for this frame. */
  text: string;
  visual: BeatVisual;
  /** Data URI of the image chosen by the source stage. */
  image: string;
  brand: { name: string; accent: string; handle: string };
  product: { title: string; price: string; discount?: string };
  angle: string;
}

export interface CaptionOverlay {
  /** SVG sized WIDTH x height. */
  svg: string;
  /** Top edge of the overlay on the frame. */
  y: number;
}

/**
 * A template decides layout (SVG frames and caption overlays) and motion hints.
 * FFmpeg does the rest, so a new template is a single file implementing this.
 */
export interface Template {
  id: TemplateId;
  /** FFmpeg xfade transition between frames. */
  transition: string;
  /** Push-in amount over a frame's duration (0.06 = 6%). */
  zoom: number;
  frame(ctx: FrameContext): string;
  caption(text: string): CaptionOverlay;
  /** Frame kinds whose captions are burned in; other lines are already printed on the frame. */
  captionsOn: readonly FrameKind[];
  /** Maximum words per caption cue. */
  captionWords: number;
}

export function svgDoc(body: string, defs = '', height = HEIGHT): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${WIDTH}" height="${height}" viewBox="0 0 ${WIDTH} ${height}"><defs>${defs}</defs>${body}</svg>`;
}

export function coverImage(
  href: string,
  x: number,
  y: number,
  w: number,
  h: number,
  radius = 0,
  id = 'clip',
): {
  defs: string;
  body: string;
} {
  return {
    defs: `<clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}"/></clipPath>`,
    body: `<image href="${href}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id})"/>`,
  };
}

/** Stories-style progress segments along the top edge. */
export function progressBars(index: number, count: number, color = '#ffffff'): string {
  const left = 60;
  const total = WIDTH - 120;
  const gap = 10;
  const width = (total - gap * (count - 1)) / count;
  return Array.from({ length: count }, (_, i) => {
    const x = left + i * (width + gap);
    return `<rect x="${x.toFixed(1)}" y="96" width="${width.toFixed(1)}" height="6" rx="3" fill="${color}" opacity="${i <= index ? 0.95 : 0.35}"/>`;
  }).join('');
}

export const SHADOW_FILTER =
  '<filter id="shadow" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="24" stdDeviation="28" flood-color="#000" flood-opacity="0.28"/></filter>';
