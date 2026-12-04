import type { MediaMeasurements } from '@aca/core';
import { FFPROBE, ffmpeg, run } from './ffmpeg.ts';

interface ProbeStream {
  codec_type: string;
  width?: number;
  height?: number;
  avg_frame_rate?: string;
}

/** Extracts what automated QC needs: format facts from ffprobe, loudness and black frames from one FFmpeg pass. */
export async function measure(file: string, signal?: AbortSignal): Promise<MediaMeasurements> {
  const probe = await run(
    FFPROBE,
    ['-v', 'error', '-print_format', 'json', '-show_streams', '-show_format', file],
    signal,
  );
  const info = JSON.parse(probe.stdout) as { streams: ProbeStream[]; format: { duration?: string } };
  const video = info.streams.find((s) => s.codec_type === 'video');
  const hasAudio = info.streams.some((s) => s.codec_type === 'audio');
  const durationSec = Number(info.format.duration ?? 0);

  const graph = hasAudio
    ? '[0:v]blackdetect=d=0.2:pix_th=0.08[v];[0:a]ebur128=peak=true[a]'
    : '[0:v]blackdetect=d=0.2:pix_th=0.08[v]';
  const maps = hasAudio ? ['-map', '[v]', '-map', '[a]'] : ['-map', '[v]'];
  const analysis = await ffmpeg(
    ['-nostats', '-i', file, '-filter_complex', graph, ...maps, '-f', 'null', '-'],
    signal,
  );

  return {
    durationSec,
    width: video?.width ?? 0,
    height: video?.height ?? 0,
    fps: parseRate(video?.avg_frame_rate),
    hasAudio,
    integratedLufs: hasAudio ? parseLoudness(analysis.stderr) : null,
    truePeakDb: hasAudio ? parseTruePeak(analysis.stderr) : null,
    blackRatio: durationSec > 0 ? parseBlackSeconds(analysis.stderr) / durationSec : 0,
  };
}

export function parseRate(rate: string | undefined): number {
  if (!rate) return 0;
  const [num, den] = rate.split('/').map(Number);
  return den ? num! / den : Number(num);
}

/** Reads "I: -14.2 LUFS" from the ebur128 summary. */
export function parseLoudness(stderr: string): number | null {
  const summary = stderr.slice(stderr.lastIndexOf('Summary:'));
  const match = summary.match(/I:\s+(-?[\d.]+|-inf) LUFS/);
  if (!match) return null;
  return match[1] === '-inf' ? Number.NEGATIVE_INFINITY : Number(match[1]);
}

/** Reads "Peak: -1.3 dBFS" from the true-peak section of the ebur128 summary. */
export function parseTruePeak(stderr: string): number | null {
  const summary = stderr.slice(stderr.lastIndexOf('Summary:'));
  const match = summary.match(/True peak:\s+Peak:\s+(-?[\d.]+|-inf) dBFS/);
  if (!match) return null;
  return match[1] === '-inf' ? Number.NEGATIVE_INFINITY : Number(match[1]);
}

export function parseBlackSeconds(stderr: string): number {
  let total = 0;
  for (const match of stderr.matchAll(/black_duration:([\d.]+)/g)) total += Number(match[1]);
  return total;
}
