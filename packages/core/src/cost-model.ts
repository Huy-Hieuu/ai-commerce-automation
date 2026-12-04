/**
 * Cost model. Every number in DEFAULT_PRICE_BOOK is an ESTIMATE used for planning
 * and for the demo; replace it with your negotiated prices. See docs/COSTS.md.
 */
export interface PriceBook {
  /** USD per 1M input tokens of the script model. */
  llmInputPerMTok: number;
  /** USD per 1M output tokens of the script model. */
  llmOutputPerMTok: number;
  /** USD per 1M characters of text-to-speech. */
  ttsPerMChar: number;
  /** USD per generated image. */
  imagePerImage: number;
  /** USD per image analysed by the vision model. */
  visionPerImage: number;
  /** USD per vCPU-second of render compute. */
  renderPerCpuSecond: number;
  /** USD per GB-month of object storage. */
  storagePerGbMonth: number;
  /** USD per hour of a trained human reviewer, fully loaded. */
  reviewerPerHour: number;
}

export const DEFAULT_PRICE_BOOK: PriceBook = {
  llmInputPerMTok: 0.4,
  llmOutputPerMTok: 1.6,
  ttsPerMChar: 15,
  imagePerImage: 0.04,
  visionPerImage: 0.002,
  renderPerCpuSecond: 0.000012,
  storagePerGbMonth: 0.023,
  reviewerPerHour: 4.5,
};

export const COST_KINDS = ['llm', 'tts', 'image', 'vision', 'render', 'storage', 'review'] as const;
export type CostKind = (typeof COST_KINDS)[number];

export type Usage =
  | { kind: 'llm'; inputTokens: number; outputTokens: number }
  | { kind: 'tts'; characters: number }
  | { kind: 'image'; images: number }
  | { kind: 'vision'; images: number }
  | { kind: 'render'; cpuSeconds: number }
  | { kind: 'storage'; bytes: number; months: number }
  | { kind: 'review'; seconds: number };

export interface CostLine {
  kind: CostKind;
  quantity: number;
  unit: string;
  amountUsd: number;
}

const GB = 1024 ** 3;

export function priceUsage(usage: Usage, book: PriceBook = DEFAULT_PRICE_BOOK): CostLine {
  switch (usage.kind) {
    case 'llm': {
      const tokens = usage.inputTokens + usage.outputTokens;
      const amountUsd =
        (usage.inputTokens * book.llmInputPerMTok + usage.outputTokens * book.llmOutputPerMTok) / 1e6;
      return { kind: 'llm', quantity: tokens, unit: 'tokens', amountUsd };
    }
    case 'tts':
      return {
        kind: 'tts',
        quantity: usage.characters,
        unit: 'chars',
        amountUsd: (usage.characters * book.ttsPerMChar) / 1e6,
      };
    case 'image':
      return {
        kind: 'image',
        quantity: usage.images,
        unit: 'images',
        amountUsd: usage.images * book.imagePerImage,
      };
    case 'vision':
      return {
        kind: 'vision',
        quantity: usage.images,
        unit: 'images',
        amountUsd: usage.images * book.visionPerImage,
      };
    case 'render':
      return {
        kind: 'render',
        quantity: usage.cpuSeconds,
        unit: 'cpu-s',
        amountUsd: usage.cpuSeconds * book.renderPerCpuSecond,
      };
    case 'storage':
      return {
        kind: 'storage',
        quantity: usage.bytes,
        unit: 'bytes',
        amountUsd: (usage.bytes / GB) * usage.months * book.storagePerGbMonth,
      };
    case 'review':
      return {
        kind: 'review',
        quantity: usage.seconds,
        unit: 'seconds',
        amountUsd: (usage.seconds / 3600) * book.reviewerPerHour,
      };
  }
}

/** What one started asset consumes before review, on average. */
export interface AssetWorkload {
  llmInputTokens: number;
  llmOutputTokens: number;
  ttsCharacters: number;
  generatedImages: number;
  visionImages: number;
  renderCpuSeconds: number;
  storedBytes: number;
  storageMonths: number;
  reviewSeconds: number;
}

export interface YieldAssumptions {
  /** Share of started assets that fail permanently in the pipeline (dead-lettered). */
  pipelineFailureRate: number;
  /** Extra compute spent on retried attempts, as a share of the base cost. */
  retryOverhead: number;
  /** Share of produced assets a human looks at (1 = 100% review). */
  reviewFraction: number;
  /** Share of produced assets that end up approved (human approved or auto-approved). */
  approvalRate: number;
}

export const DEFAULT_WORKLOAD: AssetWorkload = {
  llmInputTokens: 2_500,
  llmOutputTokens: 900,
  ttsCharacters: 600,
  generatedImages: 0.5,
  visionImages: 4,
  renderCpuSeconds: 120,
  storedBytes: 12 * 1024 ** 2,
  storageMonths: 6,
  reviewSeconds: 45,
};

export const DEFAULT_YIELD: YieldAssumptions = {
  pipelineFailureRate: 0.04,
  retryOverhead: 0.08,
  reviewFraction: 1,
  approvalRate: 0.8,
};

export interface UnitCost {
  /** Machine cost of one started asset including retries. */
  generationUsd: number;
  /** Human review cost of one reviewed asset. */
  reviewUsd: number;
  /** Fully loaded cost of one approved asset, including waste from failures and rejections. */
  perApprovedUsd: number;
  breakdown: Record<CostKind, number>;
}

/**
 * Cost per approved asset:
 *   started per approved = 1 / ((1 - f) * a)
 *   cost per approved    = generation / ((1 - f) * a) + review * r / a
 * where f = pipeline failure rate, a = approval rate, r = review fraction.
 * Failed assets are charged their full generation cost (conservative).
 */
export function unitCost(
  workload: AssetWorkload = DEFAULT_WORKLOAD,
  yields: YieldAssumptions = DEFAULT_YIELD,
  book: PriceBook = DEFAULT_PRICE_BOOK,
): UnitCost {
  const lines = [
    priceUsage(
      { kind: 'llm', inputTokens: workload.llmInputTokens, outputTokens: workload.llmOutputTokens },
      book,
    ),
    priceUsage({ kind: 'tts', characters: workload.ttsCharacters }, book),
    priceUsage({ kind: 'image', images: workload.generatedImages }, book),
    priceUsage({ kind: 'vision', images: workload.visionImages }, book),
    priceUsage({ kind: 'render', cpuSeconds: workload.renderCpuSeconds }, book),
    priceUsage({ kind: 'storage', bytes: workload.storedBytes, months: workload.storageMonths }, book),
  ];
  const retryFactor = 1 + yields.retryOverhead;
  const generationUsd = lines.reduce((sum, line) => sum + line.amountUsd, 0) * retryFactor;
  const reviewUsd = priceUsage({ kind: 'review', seconds: workload.reviewSeconds }, book).amountUsd;

  const producedShare = (1 - yields.pipelineFailureRate) * yields.approvalRate;
  if (producedShare <= 0) throw new Error('Approval rate and failure rate leave no approved assets');
  const startedPerApproved = 1 / producedShare;
  const reviewedPerApproved = yields.reviewFraction / yields.approvalRate;

  const breakdown = Object.fromEntries(
    lines.map((line) => [line.kind, line.amountUsd * retryFactor * startedPerApproved]),
  ) as Record<CostKind, number>;
  breakdown.review = reviewUsd * reviewedPerApproved;

  return {
    generationUsd,
    reviewUsd,
    perApprovedUsd: generationUsd * startedPerApproved + reviewUsd * reviewedPerApproved,
    breakdown,
  };
}

/** Realised cost per approved asset from ledger totals. Returns null when nothing is approved yet. */
export function costPerApproved(totalCostUsd: number, approvedCount: number): number | null {
  return approvedCount > 0 ? totalCostUsd / approvedCount : null;
}
