/** Caption cues: built from timed script segments, validated by QC, exported as WebVTT. */
export interface Cue {
  startSec: number;
  endSec: number;
  text: string;
}

export interface TimedSegment {
  text: string;
  startSec: number;
  endSec: number;
}

/**
 * Splits each segment into balanced short cues (at most `maxWords` words each) and spreads the
 * segment's time across them proportionally to their character length.
 */
export function buildCues(segments: readonly TimedSegment[], maxWords = 4): Cue[] {
  const cues: Cue[] = [];
  for (const segment of segments) {
    const words = glueAcronymNumbers(segment.text.split(/\s+/).filter(Boolean));
    if (words.length === 0) continue;
    // Balanced chunks: 5 words at max 4 become 3 + 2, never 4 + 1.
    const count = Math.ceil(words.length / maxWords);
    const size = Math.ceil(words.length / count);
    const chunks: string[] = [];
    for (let i = 0; i < words.length; i += size) chunks.push(words.slice(i, i + size).join(' '));
    const totalChars = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
    const span = segment.endSec - segment.startSec;
    let cursor = segment.startSec;
    for (const chunk of chunks) {
      const length = (span * chunk.length) / totalChars;
      cues.push({ startSec: round(cursor), endSec: round(cursor + length), text: chunk });
      cursor += length;
    }
  }
  return cues;
}

export interface CueIssue {
  index: number;
  code: 'empty' | 'too_short' | 'too_fast' | 'overlap' | 'out_of_bounds' | 'inverted';
  message: string;
}

export interface CueLimits {
  minDurationSec: number;
  maxCharsPerSecond: number;
}

export const DEFAULT_CUE_LIMITS: CueLimits = { minDurationSec: 0.4, maxCharsPerSecond: 22 };

export function validateCues(
  cues: readonly Cue[],
  durationSec: number,
  limits = DEFAULT_CUE_LIMITS,
): CueIssue[] {
  const issues: CueIssue[] = [];
  cues.forEach((cue, index) => {
    const length = cue.endSec - cue.startSec;
    if (!cue.text.trim()) issues.push({ index, code: 'empty', message: 'Empty caption' });
    if (length <= 0) {
      issues.push({ index, code: 'inverted', message: 'Cue ends before it starts' });
      return;
    }
    if (length < limits.minDurationSec) {
      issues.push({
        index,
        code: 'too_short',
        message: `Shown ${length.toFixed(2)}s, below ${limits.minDurationSec}s`,
      });
    }
    if (cue.text.length / length > limits.maxCharsPerSecond) {
      issues.push({
        index,
        code: 'too_fast',
        message: `${(cue.text.length / length).toFixed(1)} chars/s is hard to read`,
      });
    }
    if (cue.startSec < 0 || cue.endSec > durationSec + 0.05) {
      issues.push({ index, code: 'out_of_bounds', message: 'Cue outside the video duration' });
    }
    const previous = cues[index - 1];
    if (previous && cue.startSec < previous.endSec - 0.01) {
      issues.push({ index, code: 'overlap', message: 'Cue overlaps the previous one' });
    }
  });
  return issues;
}

export function toWebVtt(cues: readonly Cue[]): string {
  const body = cues.map(
    (cue, i) => `${i + 1}\n${timestamp(cue.startSec)} --> ${timestamp(cue.endSec)}\n${cue.text}`,
  );
  return `WEBVTT\n\n${body.join('\n\n')}\n`;
}

function timestamp(seconds: number): string {
  const ms = Math.round(seconds * 1000);
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  const pad = (n: number, width = 2) => String(n).padStart(width, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)}.${pad(ms % 1000, 3)}`;
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/** Keeps "SPF 50" or "UV 400" together (one cue, one line): a number joins a preceding all-caps acronym. */
export function glueAcronymNumbers(words: string[]): string[] {
  const out: string[] = [];
  for (const word of words) {
    const previous = out.at(-1);
    if (previous && /^[A-Z]{2,}$/.test(previous) && /^\d/.test(word))
      out[out.length - 1] = `${previous} ${word}`;
    else out.push(word);
  }
  return out;
}
