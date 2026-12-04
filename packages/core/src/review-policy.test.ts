import { describe, expect, it } from 'vitest';
import { unitHash } from './hash.ts';
import { toReport } from './report.ts';
import { parseReviewPolicy, routeReview } from './review-policy.ts';
import { riskScore } from './risk.ts';

describe('routeReview', () => {
  it('sends everything to humans under the all policy', () => {
    expect(routeReview('a', 0, { mode: 'all' })).toBe('human');
  });

  it('always sends high-risk assets to humans', () => {
    expect(routeReview('a', 0.9, { mode: 'risk_sampled', riskThreshold: 0.5, sampleRate: 0 })).toBe('human');
  });

  it('samples low-risk assets at roughly the configured rate', () => {
    const policy = { mode: 'risk_sampled', riskThreshold: 0.5, sampleRate: 0.2 } as const;
    const ids = Array.from({ length: 5_000 }, (_, i) => `item-${i}`);
    const human = ids.filter((id) => routeReview(id, 0.1, policy) === 'human').length;
    expect(human / ids.length).toBeGreaterThan(0.17);
    expect(human / ids.length).toBeLessThan(0.23);
  });

  it('is deterministic per item', () => {
    expect(unitHash('item-42')).toBe(unitHash('item-42'));
  });
});

describe('parseReviewPolicy', () => {
  it('parses both modes and rejects garbage', () => {
    expect(parseReviewPolicy(undefined)).toEqual({ mode: 'all' });
    expect(parseReviewPolicy('risk_sampled:0.5:0.15')).toEqual({
      mode: 'risk_sampled',
      riskThreshold: 0.5,
      sampleRate: 0.15,
    });
    expect(() => parseReviewPolicy('sometimes')).toThrow();
  });
});

describe('riskScore', () => {
  const ok = toReport([{ id: 'x', label: 'x', status: 'pass', detail: '' }]);
  const warn = toReport([{ id: 'x', label: 'x', status: 'warn', detail: '' }]);

  it('scores sensitive categories and warnings higher', () => {
    const base = { compliance: ok, qc: ok, claimsUsed: 1, newTemplate: false };
    expect(riskScore({ ...base, category: 'beauty' })).toBeGreaterThan(
      riskScore({ ...base, category: 'fashion' }),
    );
    expect(riskScore({ ...base, category: 'fashion', qc: warn })).toBeGreaterThan(
      riskScore({ ...base, category: 'fashion' }),
    );
  });

  it('maxes out when a gate failed', () => {
    const fail = toReport([{ id: 'x', label: 'x', status: 'fail', detail: '' }]);
    expect(
      riskScore({ category: 'fashion', compliance: fail, qc: ok, claimsUsed: 0, newTemplate: false }),
    ).toBe(1);
  });
});
