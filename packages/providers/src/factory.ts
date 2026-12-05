import { FakeImage } from './fake/image.ts';
import { FakeLlm } from './fake/llm.ts';
import { FakeTts } from './fake/tts.ts';
import { FakeVision } from './fake/vision.ts';
import type { OpenAiEndpoint } from './openai/http.ts';
import { OpenAiImage } from './openai/image.ts';
import { OpenAiLlm } from './openai/llm.ts';
import { OpenAiTts } from './openai/tts.ts';
import { OpenAiVision } from './openai/vision.ts';
import type { Providers } from './types.ts';

export const DRIVERS = ['fake', 'openai', 'openai_compatible'] as const;
export type Driver = (typeof DRIVERS)[number];

type Capability = keyof Providers;

const DEFAULT_MODELS: Record<Capability, string> = {
  llm: 'gpt-4.1-mini',
  vision: 'gpt-4.1-mini',
  tts: 'gpt-4o-mini-tts',
  image: 'gpt-image-1',
};

/**
 * Builds one driver per capability from environment variables:
 *   LLM_PROVIDER / VISION_PROVIDER / TTS_PROVIDER / IMAGE_PROVIDER = fake | openai | openai_compatible
 *   <CAP>_MODEL overrides the model; OPENAI_API_KEY, OPENAI_COMPATIBLE_BASE_URL, OPENAI_COMPATIBLE_API_KEY.
 */
export function createProviders(env: NodeJS.ProcessEnv = process.env): Providers {
  return {
    llm: build<Providers['llm']>(
      'llm',
      env,
      () => new FakeLlm(),
      (name, e, model) => new OpenAiLlm(name, e, model),
    ),
    vision: build<Providers['vision']>(
      'vision',
      env,
      () => new FakeVision(),
      (name, e, model) => new OpenAiVision(name, e, model),
    ),
    tts: build<Providers['tts']>(
      'tts',
      env,
      () => new FakeTts(),
      (name, e, model) => new OpenAiTts(name, e, model),
    ),
    image: build<Providers['image']>(
      'image',
      env,
      () => new FakeImage(),
      (name, e, model) => new OpenAiImage(name, e, model),
    ),
  };
}

function build<T>(
  capability: Capability,
  env: NodeJS.ProcessEnv,
  fake: () => T,
  openai: (name: string, endpoint: OpenAiEndpoint, model: string) => T,
): T {
  const key = capability.toUpperCase();
  const driver = (env[`${key}_PROVIDER`] ?? 'fake') as Driver;
  const model = env[`${key}_MODEL`] ?? DEFAULT_MODELS[capability];
  switch (driver) {
    case 'fake':
      return fake();
    case 'openai':
      if (!env.OPENAI_API_KEY) throw new Error(`${key}_PROVIDER=openai needs OPENAI_API_KEY`);
      return openai(
        'openai',
        { baseUrl: env.OPENAI_BASE_URL ?? 'https://api.openai.com/v1', apiKey: env.OPENAI_API_KEY },
        model,
      );
    case 'openai_compatible':
      if (!env.OPENAI_COMPATIBLE_BASE_URL)
        throw new Error(`${key}_PROVIDER=openai_compatible needs OPENAI_COMPATIBLE_BASE_URL`);
      return openai(
        'openai_compatible',
        { baseUrl: env.OPENAI_COMPATIBLE_BASE_URL, apiKey: env.OPENAI_COMPATIBLE_API_KEY },
        model,
      );
    default:
      throw new Error(`Unknown ${key}_PROVIDER "${driver}", expected one of ${DRIVERS.join(', ')}`);
  }
}
