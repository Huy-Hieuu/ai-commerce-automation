import { type LlmProvider, type LlmRequest, type LlmResult, ProviderError } from '../types.ts';
import { type OpenAiEndpoint, postJson } from './http.ts';

interface ChatResponse {
  choices: { message: { content: string } }[];
  usage?: { prompt_tokens: number; completion_tokens: number };
}

export class OpenAiLlm implements LlmProvider {
  constructor(
    readonly name: string,
    private readonly endpoint: OpenAiEndpoint,
    private readonly model: string,
  ) {}

  async generateJson<T>(request: LlmRequest<T>): Promise<LlmResult<T>> {
    const response = await postJson(
      this.endpoint,
      '/chat/completions',
      {
        model: this.model,
        temperature: 0.8,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: request.system },
          { role: 'user', content: request.prompt },
        ],
      },
      request.signal,
    );
    const data = (await response.json()) as ChatResponse;
    const content = data.choices[0]?.message.content ?? '';
    let parsed: unknown;
    try {
      parsed = JSON.parse(content);
    } catch {
      throw new ProviderError('Model did not return JSON', true);
    }
    const result = request.schema.safeParse(parsed);
    if (!result.success)
      throw new ProviderError(`Model output failed validation: ${result.error.message}`, true);
    return {
      value: result.data,
      usage: {
        estimated: !data.usage,
        inputTokens: data.usage?.prompt_tokens ?? Math.ceil((request.system + request.prompt).length / 4),
        outputTokens: data.usage?.completion_tokens ?? Math.ceil(content.length / 4),
      },
    };
  }
}
