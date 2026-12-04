import type { TtsProvider, TtsResult } from '../types.ts';
import { wavDurationSec } from '../wav.ts';
import { type OpenAiEndpoint, postJson } from './http.ts';

export class OpenAiTts implements TtsProvider {
  constructor(
    readonly name: string,
    private readonly endpoint: OpenAiEndpoint,
    private readonly model: string,
  ) {}

  async synthesize(text: string, options: { voice?: string; signal?: AbortSignal }): Promise<TtsResult> {
    const response = await postJson(
      this.endpoint,
      '/audio/speech',
      { model: this.model, input: text, voice: options.voice ?? 'alloy', response_format: 'wav' },
      options.signal,
    );
    const audio = Buffer.from(await response.arrayBuffer());
    return {
      audio,
      format: 'wav',
      durationSec: wavDurationSec(audio),
      usage: { estimated: false, characters: text.length },
    };
  }
}
