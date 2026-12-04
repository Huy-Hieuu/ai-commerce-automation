import { countStatus, type Report } from './report.ts';

/** Categories where wrong claims cause real harm get reviewed more strictly. */
export const SENSITIVE_CATEGORIES = ['beauty', 'health', 'supplements', 'baby', 'electronics'] as const;

export interface RiskInput {
  category: string;
  compliance: Report;
  qc: Report;
  claimsUsed: number;
  /** First assets from a new template or brand are always riskier. */
  newTemplate: boolean;
}

/** 0 (safe) .. 1 (risky). Drives review lane ordering and sampled-review eligibility. */
export function riskScore(input: RiskInput): number {
  let score = 0.1;
  if ((SENSITIVE_CATEGORIES as readonly string[]).includes(input.category)) score += 0.3;
  score += 0.15 * countStatus(input.compliance, 'warn');
  score += 0.1 * countStatus(input.qc, 'warn');
  score += 0.05 * Math.min(input.claimsUsed, 4);
  if (input.newTemplate) score += 0.2;
  if (!input.compliance.passed || !input.qc.passed) score = 1;
  return Math.min(1, Math.round(score * 100) / 100);
}
