import { describe, expect, it } from 'vitest';
import { planCapacity, tierFor } from './capacity-model.ts';

describe('planCapacity', () => {
  it('picks the tier by volume', () => {
    expect(tierFor(100).tier).toBe('pilot');
    expect(tierFor(1_000).tier).toBe('scale');
    expect(tierFor(10_000).tier).toBe('factory');
  });

  it('starts more assets than it approves', () => {
    const plan = planCapacity(100);
    expect(plan.startedPerDay).toBeGreaterThan(plan.approvedPerDay / 0.8);
    expect(plan.reviewedPerDay).toBeCloseTo(plan.approvedPerDay / 0.8);
  });

  it('scales render nodes and reviewers with volume', () => {
    const pilot = planCapacity(100);
    const scale = planCapacity(1_000);
    expect(pilot.renderNodes).toBe(1);
    expect(scale.renderNodes).toBeGreaterThan(pilot.renderNodes);
    expect(scale.reviewers).toBeGreaterThan(pilot.reviewers);
  });

  it('sampled review at factory tier cuts reviewers per approved asset', () => {
    const scale = planCapacity(2_000);
    const factory = planCapacity(2_001);
    expect(factory.reviewers).toBeLessThan(scale.reviewers);
    expect(factory.costPerApprovedUsd).toBeLessThan(scale.costPerApprovedUsd);
  });

  it('daily cost is unit cost times volume', () => {
    const plan = planCapacity(1_000);
    expect(plan.costPerDayUsd).toBeCloseTo(plan.costPerApprovedUsd * 1_000);
  });

  it('rejects non-positive volume', () => {
    expect(() => planCapacity(0)).toThrow();
  });
});
