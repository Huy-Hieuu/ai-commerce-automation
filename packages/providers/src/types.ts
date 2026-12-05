import type { ZodType } from 'zod';

/**
 * Model providers, split by capability (ADR 006). Every call returns usage so
 * the caller can write cost entries; `estimated` is true when usage is not metered.
 */
export interface ProviderUsage {
  estimated: boolean;
}

export interface LlmRequest<T> {
  /** Stable task name, e.g. "script". The fake driver dispatches on it. */
  task: string;
  system: string;
  prompt: string;
  schema: ZodType<T>;
  /** Structured input the prompt was built from. Real drivers ignore it; the fake driver uses it. */
  input: unknown;
  signal?: AbortSignal;
}

export interface LlmResult<T> {
  value: T;
  usage: ProviderUsage & { inputTokens: number; outputTokens: number };
}

export interface LlmProvider {
  readonly name: string;
  generateJson<T>(request: LlmRequest<T>): Promise<LlmResult<T>>;
}

export interface VisionCandidate {
  id: string;
  png: Buffer;
  tags: readonly string[];
}

export interface VisionProvider {
  readonly name: string;
  /** Scores how well each image fits the query, 0..1, highest first. */
  rank(
    query: string,
    candidates: readonly VisionCandidate[],
    signal?: AbortSignal,
  ): Promise<{ ranking: { id: string; score: number }[]; usage: ProviderUsage & { images: number } }>;
}

export interface TtsResult {
  /** WAV or MP3 bytes. */
  audio: Buffer;
  format: 'wav' | 'mp3';
  durationSec: number;
  usage: ProviderUsage & { characters: number };
}

export interface TtsProvider {
  readonly name: string;
  synthesize(text: string, options: { voice?: string; signal?: AbortSignal }): Promise<TtsResult>;
}

export interface ImageResult {
  png: Buffer;
  /** Provenance recorded in the licence of the stored file. */
  provenance: { provider: string; model: string; runId: string };
  usage: ProviderUsage & { images: number };
}

export interface ImageProvider {
  readonly name: string;
  generate(
    prompt: string,
    options: {
      width: number;
      height: number;
      seed: string;
      palette?: readonly string[];
      signal?: AbortSignal;
    },
  ): Promise<ImageResult>;
}

export interface Providers {
  llm: LlmProvider;
  vision: VisionProvider;
  tts: TtsProvider;
  image: ImageProvider;
}

export class ProviderError extends Error {
  constructor(
    message: string,
    /** False for errors a retry cannot fix (bad request, auth). */
    readonly retryable: boolean,
  ) {
    super(message);
    this.name = 'ProviderError';
  }
}
