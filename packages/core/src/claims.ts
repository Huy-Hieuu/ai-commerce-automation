/**
 * Claim safety. Two layers:
 * 1. Banned patterns: phrases no asset may contain regardless of product (medical, guarantees, fake urgency...).
 * 2. Support check: every claim the script relies on must come from the product's approved claim list,
 *    and every number shown (price, percent) must match the product facts.
 */
export interface BannedPattern {
  id: string;
  pattern: RegExp;
  reason: string;
}

export const BANNED_PATTERNS: readonly BannedPattern[] = [
  {
    id: 'medical',
    pattern: /\b(cures?|cured|heals?|treats?|prevents?)\b/i,
    reason: 'Medical or therapeutic claim',
  },
  { id: 'guarantee', pattern: /\bguarantee[ds]?\b/i, reason: 'Outcome guarantee' },
  {
    id: 'regulatory',
    pattern: /\b(fda|clinically|dermatologist)[- ](approved|proven|tested)\b/i,
    reason: 'Regulatory or clinical endorsement claim',
  },
  {
    id: 'absolute-superlative',
    pattern: /\b(best|#1|number one)\s+(in|on)\s+the\s+(world|market|planet)\b/i,
    reason: 'Unverifiable absolute superlative',
  },
  {
    id: 'weight-loss',
    pattern: /\b(lose|drop|burn)\s+\d+\s?(kg|kgs|lbs?|pounds)\b/i,
    reason: 'Weight-loss result claim',
  },
  { id: 'fake-urgency', pattern: /\bonly\s+\d+\s+left\b/i, reason: 'Unverifiable scarcity claim' },
  {
    id: 'price-superlative',
    pattern: /\b(cheapest|lowest price)\b/i,
    reason: 'Unverifiable price comparison',
  },
  {
    id: 'absolute-safety',
    pattern: /\b100%\s+(safe|natural|effective|organic)\b/i,
    reason: 'Absolute safety or purity claim',
  },
  { id: 'income', pattern: /\b(get rich|passive income|make \$\d+)\b/i, reason: 'Income claim' },
];

export interface ClaimFinding {
  id: string;
  reason: string;
  match: string;
}

export function scanBannedClaims(
  text: string,
  patterns: readonly BannedPattern[] = BANNED_PATTERNS,
): ClaimFinding[] {
  const findings: ClaimFinding[] = [];
  for (const { id, pattern, reason } of patterns) {
    const match = text.match(pattern);
    if (match) findings.push({ id, reason, match: match[0] });
  }
  return findings;
}

/** Claim ids the script used that are not on the product's approved list. */
export function unsupportedClaims(
  claimsUsed: readonly string[],
  approvedClaimIds: readonly string[],
): string[] {
  const approved = new Set(approvedClaimIds);
  return claimsUsed.filter((claim) => !approved.has(claim));
}

/**
 * Numbers presented as price or percentage must exist in the product facts.
 * Returns the numeric tokens that are not backed by a fact, e.g. "70%" when the discount is 30%.
 */
const NUMERIC_CLAIM = /(\$\s?\d+(?:[.,]\d+)?|\d+(?:[.,]\d+)?\s?%|\d+(?:[.,]\d+)?\s?k?\s?(?:đ|vnd))/gi;

const normaliseNumber = (value: string) => value.replace(/\s+/g, '').toLowerCase();

export function unbackedNumbers(text: string, facts: readonly string[]): string[] {
  const backed = new Set((facts.join(' ').match(NUMERIC_CLAIM) ?? []).map(normaliseNumber));
  const shown = new Set((text.match(NUMERIC_CLAIM) ?? []).map(normaliseNumber));
  return [...shown].filter((token) => !backed.has(token));
}
