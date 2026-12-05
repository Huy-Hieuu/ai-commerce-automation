import { ProviderError } from '../types.ts';

export interface OpenAiEndpoint {
  baseUrl: string;
  apiKey?: string;
}

/** Minimal OpenAI-protocol HTTP call. Works with OpenAI and compatible servers (vLLM, Ollama, LM Studio, gateways). */
export async function postJson(
  endpoint: OpenAiEndpoint,
  path: string,
  body: unknown,
  signal?: AbortSignal,
): Promise<Response> {
  const response = await fetch(`${endpoint.baseUrl.replace(/\/$/, '')}${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(endpoint.apiKey ? { authorization: `Bearer ${endpoint.apiKey}` } : {}),
    },
    body: JSON.stringify(body),
    signal,
  });
  if (!response.ok) {
    const text = await response.text().catch(() => '');
    // 408, 409, 429 and 5xx are worth retrying; other 4xx mean the request itself is wrong.
    const retryable = response.status >= 500 || [408, 409, 429].includes(response.status);
    throw new ProviderError(`${path} returned ${response.status}: ${text.slice(0, 300)}`, retryable);
  }
  return response;
}
