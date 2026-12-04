import { unitHash } from './hash.ts';

/**
 * Who reviews an asset that passed automated QC.
 * - `all`: every asset goes to a human (pilot and scale tiers).
 * - `risk_sampled`: high-risk assets always go to a human; low-risk assets are sampled.
 *   The rest are auto-approved and audited later (factory tier).
 */
export type ReviewPolicy =
  | { mode: 'all' }
  | { mode: 'risk_sampled'; riskThreshold: number; sampleRate: number };

export type ReviewRoute = 'human' | 'auto_approve';

export function routeReview(itemId: string, risk: number, policy: ReviewPolicy): ReviewRoute {
  if (policy.mode === 'all') return 'human';
  if (risk >= policy.riskThreshold) return 'human';
  return unitHash(itemId) < policy.sampleRate ? 'human' : 'auto_approve';
}

export function parseReviewPolicy(value: string | undefined): ReviewPolicy {
  if (!value || value === 'all') return { mode: 'all' };
  const match = value.match(/^risk_sampled:(0?\.\d+|1(?:\.0)?):(0?\.\d+|1(?:\.0)?)$/);
  if (!match)
    throw new Error(`Invalid REVIEW_POLICY "${value}", expected "all" or "risk_sampled:<threshold>:<rate>"`);
  return { mode: 'risk_sampled', riskThreshold: Number(match[1]), sampleRate: Number(match[2]) };
}
