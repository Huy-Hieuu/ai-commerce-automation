import { z } from 'zod';
import { ProviderError, type VisionCandidate, type VisionProvider } from '../types.ts';
import { type OpenAiEndpoint, postJson } from './http.ts';

const RankingSchema = z.object({
  scores: z.array(z.object({ id: z.string(), score: z.number().min(0).max(1) })),
});

export class OpenAiVision implements VisionProvider {
  constructor(
    readonly name: string,
    private readonly endpoint: OpenAiEndpoint,
    private readonly model: string,
  ) {}

  async rank(query: string, candidates: readonly VisionCandidate[], signal?: AbortSignal) {
    const content = [
      {
        type: 'text',
        text: `Score how well each image fits this shot: "${query}". Reply as JSON {"scores":[{"id":"...","score":0..1}]}. Image ids in order: ${candidates.map((c) => c.id).join(', ')}`,
      },
      ...candidates.map((c) => ({
        type: 'image_url',
        image_url: { url: `data:image/png;base64,${c.png.toString('base64')}`, detail: 'low' },
      })),
    ];
    const response = await postJson(
      this.endpoint,
      '/chat/completions',
      { model: this.model, response_format: { type: 'json_object' }, messages: [{ role: 'user', content }] },
      signal,
    );
    const data = (await response.json()) as { choices: { message: { content: string } }[] };
    const parsed = RankingSchema.safeParse(JSON.parse(data.choices[0]?.message.content ?? '{}'));
    if (!parsed.success) throw new ProviderError('Vision ranking failed validation', true);
    const ranking = [...parsed.data.scores].sort((a, b) => b.score - a.score);
    return { ranking, usage: { estimated: true, images: candidates.length } };
  }
}
