import { speechSeconds } from '../estimate.ts';
import type { TtsProvider, TtsResult } from '../types.ts';
import { silentWav } from '../wav.ts';

/**
 * Returns a silent track as long as the line would take to speak, so timing,
 * captions and audio mixing behave as with a real voice ("text on screen" style).
 */
export class FakeTts implements TtsProvider {
  readonly name = 'fake';

  async synthesize(text: string): Promise<TtsResult> {
    const durationSec = speechSeconds(text);
    return {
      audio: silentWav(durationSec),
      format: 'wav',
      durationSec,
      usage: { estimated: true, characters: text.length },
    };
  }
}
