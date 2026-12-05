import { ffmpeg } from '../ffmpeg.ts';

/**
 * Procedurally generated music beds for the demo library (owned, generated in-repo, no third-party rights).
 * A pad plays a four-chord loop over a soft kick and hat pattern.
 */
export interface MusicMood {
  id: string;
  title: string;
  bpm: number;
  /** Four chords, three frequencies each (Hz). */
  chords: [number, number, number][];
}

export const MUSIC_MOODS: readonly MusicMood[] = [
  {
    id: 'warm-morning',
    title: 'Warm Morning',
    bpm: 96,
    chords: [
      [220, 261.63, 329.63],
      [174.61, 220, 261.63],
      [261.63, 329.63, 392],
      [196, 246.94, 293.66],
    ],
  },
  {
    id: 'city-bright',
    title: 'City Bright',
    bpm: 118,
    chords: [
      [261.63, 329.63, 392],
      [196, 246.94, 293.66],
      [220, 261.63, 329.63],
      [174.61, 220, 261.63],
    ],
  },
  {
    id: 'soft-focus',
    title: 'Soft Focus',
    bpm: 84,
    chords: [
      [146.83, 220, 293.66],
      [130.81, 196, 261.63],
      [164.81, 246.94, 329.63],
      [146.83, 196, 246.94],
    ],
  },
];

export function musicExpression(mood: MusicMood): string {
  const beat = 60 / mood.bpm;
  const bar = beat * 4;
  const loop = bar * 4;
  const pick = (voice: number) => {
    const f = mood.chords.map((chord) => chord[voice]!.toFixed(2));
    return `if(lt(mod(t,${loop}),${bar}),${f[0]},if(lt(mod(t,${loop}),${2 * bar}),${f[1]},if(lt(mod(t,${loop}),${3 * bar}),${f[2]},${f[3]})))`;
  };
  const envelope = `(1-exp(-mod(t,${bar})*3))*(0.75+0.25*exp(-mod(t,${bar})*0.8))`;
  const pad = [0, 1, 2].map((v) => `0.07*sin(2*PI*${pick(v)}*t)+0.025*sin(4*PI*${pick(v)}*t)`).join('+');
  const kick = `0.35*exp(-mod(t,${beat})*16)*sin(2*PI*(48+70*exp(-mod(t,${beat})*28))*t)`;
  const hat = `0.025*exp(-mod(t+${beat / 2},${beat})*45)*(random(0)*2-1)`;
  return `${envelope}*(${pad})+${kick}+${hat}`;
}

export async function generateMusic(mood: MusicMood, output: string, durationSec = 32): Promise<void> {
  await ffmpeg([
    '-f',
    'lavfi',
    '-i',
    `aevalsrc='${musicExpression(mood)}':s=44100:d=${durationSec}`,
    '-af',
    'lowpass=f=6000,aecho=0.8:0.6:70:0.2,afade=t=in:d=0.5,afade=t=out:st=' +
      (durationSec - 1) +
      ':d=1,loudnorm=I=-16',
    '-ac',
    '2',
    '-ar',
    '48000',
    '-c:a',
    'aac',
    '-b:a',
    '160k',
    output,
  ]);
}
