import type { ScriptBrief } from '@aca/core';
import { estimateTokens } from '../estimate.ts';
import { type LlmProvider, type LlmRequest, type LlmResult, ProviderError } from '../types.ts';
import { writeFakeScript } from './script-writer.ts';

/** Deterministic LLM: dispatches on the task name and validates against the caller's schema like a real driver. */
export class FakeLlm implements LlmProvider {
  readonly name = 'fake';

  async generateJson<T>(request: LlmRequest<T>): Promise<LlmResult<T>> {
    if (request.task !== 'script')
      throw new ProviderError(`Fake LLM has no responder for task "${request.task}"`, false);
    const raw = writeFakeScript(request.input as ScriptBrief);
    const value = request.schema.parse(raw);
    return {
      value,
      usage: {
        estimated: true,
        inputTokens: estimateTokens(request.system + request.prompt),
        outputTokens: estimateTokens(JSON.stringify(raw)),
      },
    };
  }
}
