import type { FrameKind } from './template.ts';

export interface TimelineLine {
  kind: FrameKind;
  text: string;
  /** Length of the voice-over for this line. */
  speechSec: number;
}

export interface TimelineSegment extends TimelineLine {
  startSec: number;
  endSec: number;
  /** How long the still frame must be fed to FFmpeg (visible time plus the incoming transition). */
  inputSec: number;
}

export interface Timeline {
  segments: TimelineSegment[];
  totalSec: number;
  transitionSec: number;
}

export const DEFAULT_TRANSITION_SEC = 0.35;

/**
 * Lays lines end to end. Each line is visible for max(minSec, speech + pad). A cross-fade
 * into a segment finishes exactly at its start, so captions never show over the previous frame.
 */
export function buildTimeline(
  lines: readonly TimelineLine[],
  options: { transitionSec?: number; minSec?: number; padSec?: number } = {},
): Timeline {
  const transitionSec = options.transitionSec ?? DEFAULT_TRANSITION_SEC;
  const minSec = options.minSec ?? 2;
  const padSec = options.padSec ?? 0.45;
  let cursor = 0;
  const segments = lines.map((line, i) => {
    const visible = round(Math.max(minSec, line.speechSec + padSec));
    const segment: TimelineSegment = {
      ...line,
      startSec: round(cursor),
      endSec: round(cursor + visible),
      inputSec: round(visible + (i > 0 ? transitionSec : 0)),
    };
    cursor += visible;
    return segment;
  });
  return { segments, totalSec: round(cursor), transitionSec };
}

/**
 * The window a segment's captions may use. The cross-fade into the next frame runs over the
 * last `transitionSec` of a segment, so captions stop before it and never sit on the next frame.
 */
export function captionWindows<T extends { startSec: number; endSec: number }>(
  segments: readonly T[],
  transitionSec = DEFAULT_TRANSITION_SEC,
): T[] {
  return segments.map((segment, i) =>
    i < segments.length - 1 ? { ...segment, endSec: round(segment.endSec - transitionSec) } : segment,
  );
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}
