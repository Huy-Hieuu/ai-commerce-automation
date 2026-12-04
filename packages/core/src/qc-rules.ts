import { type Cue, validateCues } from './captions.ts';
import type { ChannelRules } from './channel-rules.ts';
import { scanBannedClaims } from './claims.ts';
import { type Check, type Report, toReport } from './report.ts';

/** Measurements the render package extracts with ffprobe/ffmpeg. */
export interface MediaMeasurements {
  durationSec: number;
  width: number;
  height: number;
  fps: number;
  hasAudio: boolean;
  /** Integrated loudness (EBU R128), LUFS. */
  integratedLufs: number | null;
  /** Maximum true peak, dBTP. */
  truePeakDb: number | null;
  /** Share of the video detected as black frames. */
  blackRatio: number;
}

export interface QcInput {
  media: MediaMeasurements;
  cues: readonly Cue[];
  /** Every text a viewer can read or hear: overlays, captions, post caption. */
  texts: readonly string[];
  channel: ChannelRules;
}

export const LOUDNESS_TARGET = { minLufs: -20, maxLufs: -9, maxTruePeakDb: -0.5 };

export function evaluateQc({ media, cues, texts, channel }: QcInput): Report {
  const checks: Check[] = [];

  const durationOk =
    media.durationSec >= channel.minDurationSec && media.durationSec <= channel.maxDurationSec;
  checks.push({
    id: 'duration',
    label: 'Duration',
    status: durationOk ? 'pass' : 'fail',
    detail: `${media.durationSec.toFixed(1)}s (allowed ${channel.minDurationSec}-${channel.maxDurationSec}s)`,
  });

  const resolutionOk = media.width === channel.width && media.height === channel.height;
  checks.push({
    id: 'resolution',
    label: 'Resolution',
    status: resolutionOk ? 'pass' : 'fail',
    detail: `${media.width}x${media.height} (expected ${channel.width}x${channel.height})`,
  });

  checks.push({
    id: 'frame_rate',
    label: 'Frame rate',
    status: media.fps >= 24 ? 'pass' : 'fail',
    detail: `${media.fps.toFixed(2)} fps`,
  });

  checks.push(audioCheck(media));

  checks.push({
    id: 'black_frames',
    label: 'Black frames',
    status: media.blackRatio > 0.1 ? 'fail' : media.blackRatio > 0.02 ? 'warn' : 'pass',
    detail: `${(media.blackRatio * 100).toFixed(1)}% of runtime`,
  });

  const cueIssues = validateCues(cues, media.durationSec);
  checks.push({
    id: 'caption_timing',
    label: 'Caption timing',
    status:
      cues.length === 0 ? 'fail' : cueIssues.length === 0 ? 'pass' : cueIssues.length <= 2 ? 'warn' : 'fail',
    detail:
      cues.length === 0
        ? 'No captions'
        : cueIssues.length === 0
          ? `${cues.length} cues, all readable`
          : cueIssues.map((issue) => `#${issue.index + 1} ${issue.message}`).join('; '),
  });

  const banned = texts.flatMap((text) => scanBannedClaims(text));
  checks.push({
    id: 'banned_claims',
    label: 'Banned-claim scan',
    status: banned.length ? 'fail' : 'pass',
    detail: banned.length ? banned.map((f) => `"${f.match}" (${f.reason})`).join('; ') : 'No banned phrases',
  });

  return toReport(checks);
}

function audioCheck(media: MediaMeasurements): Check {
  if (!media.hasAudio || media.integratedLufs === null) {
    return { id: 'audio_level', label: 'Audio level', status: 'fail', detail: 'No audio track' };
  }
  const { minLufs, maxLufs, maxTruePeakDb } = LOUDNESS_TARGET;
  const lufs = media.integratedLufs;
  const peak = media.truePeakDb ?? Number.NEGATIVE_INFINITY;
  const inRange = lufs >= minLufs && lufs <= maxLufs;
  const status = !inRange
    ? lufs < minLufs - 6 || lufs > maxLufs + 3
      ? 'fail'
      : 'warn'
    : peak > maxTruePeakDb
      ? 'warn'
      : 'pass';
  return {
    id: 'audio_level',
    label: 'Audio level',
    status,
    detail: `${lufs.toFixed(1)} LUFS, peak ${Number.isFinite(peak) ? peak.toFixed(1) : '-'} dBTP (target ${minLufs} to ${maxLufs} LUFS)`,
  };
}
