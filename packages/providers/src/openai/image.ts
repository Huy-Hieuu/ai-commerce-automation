import { randomUUID } from 'node:crypto';
import { type ImageProvider, type ImageResult, ProviderError } from '../types.ts';
import { type OpenAiEndpoint, postJson } from './http.ts';

export class OpenAiImage implements ImageProvider {
  constructor(
    readonly name: string,
    private readonly endpoint: OpenAiEndpoint,
    private readonly model: string,
  ) {}

  async generate(
    prompt: string,
    options: { width: number; height: number; seed: string; signal?: AbortSignal },
  ): Promise<ImageResult> {
    const size = options.height > options.width ? '1024x1536' : '1024x1024';
    const response = await postJson(
      this.endpoint,
      '/images/generations',
      { model: this.model, prompt, size, n: 1 },
      options.signal,
    );
    const data = (await response.json()) as { data: { b64_json?: string }[] };
    const b64 = data.data[0]?.b64_json;
    if (!b64) throw new ProviderError('Image response had no b64_json payload', true);
    return {
      png: Buffer.from(b64, 'base64'),
      provenance: { provider: this.name, model: this.model, runId: randomUUID() },
      usage: { estimated: false, images: 1 },
    };
  }
}
