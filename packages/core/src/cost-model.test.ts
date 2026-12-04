import { describe, expect, it } from 'vitest';
import {
  costPerApproved,
  DEFAULT_PRICE_BOOK,
  DEFAULT_WORKLOAD,
  DEFAULT_YIELD,
  priceUsage,
  unitCost,
} from './cost-model.ts';

describe('priceUsage', () => {
  it('prices tokens per million', () => {
    const line = priceUsage({ kind: 'llm', inputTokens: 1_000_000, outputTokens: 1_000_000 });
    expect(line.amountUsd).toBeCloseTo(
      DEFAULT_PRICE_BOOK.llmInputPerMTok + DEFAULT_PRICE_BOOK.llmOutputPerMTok,
    );
    expect(line.quantity).toBe(2_000_000);
  });

  it('prices review time per hour', () => {
    expect(priceUsage({ kind: 'review', seconds: 3600 }).amountUsd).toBeCloseTo(
      DEFAULT_PRICE_BOOK.reviewerPerHour,
    );
  });

  it('prices storage per GB-month', () => {
    const line = priceUsage({ kind: 'storage', bytes: 1024 ** 3, months: 2 });
    expect(line.amountUsd).toBeCloseTo(DEFAULT_PRICE_BOOK.storagePerGbMonth * 2);
  });
});

describe('unitCost', () => {
  it('equals generation plus review when nothing fails and everything is approved', () => {
    const cost = unitCost(DEFAULT_WORKLOAD, {
      pipelineFailureRate: 0,
      retryOverhead: 0,
      reviewFraction: 1,
      approvalRate: 1,
    });
    expect(cost.perApprovedUsd).toBeCloseTo(cost.generationUsd + cost.reviewUsd);
  });

  it('charges waste from rejections and failures to approved assets', () => {
    const perfect = unitCost(DEFAULT_WORKLOAD, { ...DEFAULT_YIELD, pipelineFailureRate: 0, approvalRate: 1 });
    const real = unitCost(DEFAULT_WORKLOAD, DEFAULT_YIELD);
    expect(real.perApprovedUsd).toBeGreaterThan(perfect.perApprovedUsd);
  });

  it('gets cheaper when review is sampled instead of 100%', () => {
    const full = unitCost(DEFAULT_WORKLOAD, { ...DEFAULT_YIELD, reviewFraction: 1 });
    const sampled = unitCost(DEFAULT_WORKLOAD, { ...DEFAULT_YIELD, reviewFraction: 0.2 });
    expect(sampled.perApprovedUsd).toBeLessThan(full.perApprovedUsd);
    expect(full.breakdown.review / sampled.breakdown.review).toBeCloseTo(5);
  });

  it('breakdown sums to the total', () => {
    const cost = unitCost();
    const sum = Object.values(cost.breakdown).reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(cost.perApprovedUsd, 10);
  });

  it('refuses impossible yields', () => {
    expect(() => unitCost(DEFAULT_WORKLOAD, { ...DEFAULT_YIELD, approvalRate: 0 })).toThrow();
  });
});

describe('costPerApproved', () => {
  it('divides ledger cost by approvals', () => {
    expect(costPerApproved(12, 4)).toBe(3);
    expect(costPerApproved(12, 0)).toBeNull();
  });
});
