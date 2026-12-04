import {
  type AssetWorkload,
  DEFAULT_PRICE_BOOK,
  DEFAULT_WORKLOAD,
  DEFAULT_YIELD,
  type PriceBook,
  unitCost,
  type YieldAssumptions,
} from './cost-model.ts';
import type { PipelineStage } from './stages.ts';

/**
 * Capacity planner behind the simulator page and docs/ARCHITECTURE.md (scaling path).
 * All outputs are planning ESTIMATES derived from the assumptions below.
 */
export type CapacityTier = 'pilot' | 'scale' | 'factory';

export interface TierPolicy {
  tier: CapacityTier;
  label: string;
  /** Upper bound of approved assets per day this tier is designed for. */
  maxApprovedPerDay: number;
  /** Share of produced assets reviewed by a human. */
  reviewFraction: number;
  review: string;
  topology: string;
  controls: string[];
}

export const TIER_POLICIES: readonly TierPolicy[] = [
  {
    tier: 'pilot',
    label: 'Pilot - up to 200/day',
    maxApprovedPerDay: 200,
    reviewFraction: 1,
    review: '100% human review, single queue, reviewer sees every asset',
    topology: 'One worker host runs every stage; one queue per stage',
    controls: ['Per-stage retries and dead-letter queue', 'Daily cost report', 'Manual publish schedule'],
  },
  {
    tier: 'scale',
    label: 'Scale - up to 2,000/day',
    maxApprovedPerDay: 2_000,
    reviewFraction: 1,
    review: '100% human review with risk-ranked lanes (high-risk first, batch approve for low-risk)',
    topology:
      'Worker deployment per stage; render pool autoscaled on queue depth; provider rate-limit budgets',
    controls: [
      'Script cache keyed by product facts + template',
      'Per-provider concurrency caps and circuit breakers',
      'Daily spend budget with automatic pause',
      'Reviewer throughput and agreement tracking',
    ],
  },
  {
    tier: 'factory',
    label: 'Factory - 2,000/day and above',
    maxApprovedPerDay: Number.POSITIVE_INFINITY,
    reviewFraction: 0.3,
    review:
      'Risk-sampled review: 100% of high-risk + 15% random sample of low-risk, weekly calibration audits',
    topology:
      'Queues partitioned by brand and channel; spot-instance render farm; regional object storage + CDN',
    controls: [
      'Sampling policy with auto-tightening on defect rate',
      'Per-brand budgets and quotas',
      'Template-level kill switch',
      'Automated claim-library updates from legal',
    ],
  },
];

export interface CapacityAssumptions {
  workload: AssetWorkload;
  /** Failure, retry and approval assumptions. `reviewFraction` is taken from the tier. */
  yields: Omit<YieldAssumptions, 'reviewFraction'>;
  /** Wall-clock seconds one job occupies a worker slot, per stage. Render is sized separately. */
  stageSeconds: Record<Exclude<PipelineStage, 'render'>, number>;
  /** Jobs in flight per worker replica for IO-bound stages. */
  workerConcurrency: number;
  renderNodeVcpus: number;
  /** Hours per day machines produce, so the review queue fills during the review shift. */
  productionWindowHours: number;
  /** Target average utilisation, leaving headroom for peaks and retries. */
  utilisation: number;
  reviewerProductiveHours: number;
  reviewersPerLead: number;
}

export const DEFAULT_CAPACITY_ASSUMPTIONS: CapacityAssumptions = {
  workload: DEFAULT_WORKLOAD,
  yields: {
    pipelineFailureRate: DEFAULT_YIELD.pipelineFailureRate,
    retryOverhead: DEFAULT_YIELD.retryOverhead,
    approvalRate: DEFAULT_YIELD.approvalRate,
  },
  stageSeconds: { script: 12, source: 2, compliance: 1, caption: 15, qc: 8 },
  workerConcurrency: 8,
  renderNodeVcpus: 4,
  productionWindowHours: 10,
  utilisation: 0.6,
  reviewerProductiveHours: 6,
  reviewersPerLead: 8,
};

export interface CapacityPlan {
  tier: TierPolicy;
  approvedPerDay: number;
  startedPerDay: number;
  reviewedPerDay: number;
  renderCpuHoursPerDay: number;
  renderNodes: number;
  workerReplicas: Record<Exclude<PipelineStage, 'render'>, number>;
  reviewers: number;
  qaLeads: number;
  opsEngineers: number;
  storageGbPerMonth: number;
  costPerDayUsd: number;
  costPerApprovedUsd: number;
  costBreakdownPerApproved: Record<string, number>;
}

export function tierFor(approvedPerDay: number): TierPolicy {
  return TIER_POLICIES.find((policy) => approvedPerDay <= policy.maxApprovedPerDay) ?? TIER_POLICIES.at(-1)!;
}

export function planCapacity(
  approvedPerDay: number,
  assumptions: CapacityAssumptions = DEFAULT_CAPACITY_ASSUMPTIONS,
  book: PriceBook = DEFAULT_PRICE_BOOK,
): CapacityPlan {
  if (!(approvedPerDay > 0)) throw new Error('approvedPerDay must be positive');
  const tier = tierFor(approvedPerDay);
  const { workload, yields } = assumptions;

  const producedPerDay = approvedPerDay / yields.approvalRate;
  const startedPerDay = producedPerDay / (1 - yields.pipelineFailureRate);
  const reviewedPerDay = producedPerDay * tier.reviewFraction;
  const attemptsPerDay = startedPerDay * (1 + yields.retryOverhead);

  const windowSeconds = assumptions.productionWindowHours * 3600;
  const renderCpuSecondsPerDay = attemptsPerDay * workload.renderCpuSeconds;
  const renderNodes = Math.max(
    1,
    Math.ceil(
      renderCpuSecondsPerDay / (windowSeconds * assumptions.renderNodeVcpus * assumptions.utilisation),
    ),
  );

  const workerReplicas = Object.fromEntries(
    Object.entries(assumptions.stageSeconds).map(([stage, seconds]) => [
      stage,
      Math.max(
        1,
        Math.ceil(
          (attemptsPerDay * seconds) /
            (windowSeconds * assumptions.workerConcurrency * assumptions.utilisation),
        ),
      ),
    ]),
  ) as CapacityPlan['workerReplicas'];

  const reviewers = Math.max(
    1,
    Math.ceil((reviewedPerDay * workload.reviewSeconds) / (assumptions.reviewerProductiveHours * 3600)),
  );
  const qaLeads = Math.max(1, Math.ceil(reviewers / assumptions.reviewersPerLead));
  const opsEngineers = tier.tier === 'pilot' ? 1 : tier.tier === 'scale' ? 2 : 4;

  const unit = unitCost(workload, { ...yields, reviewFraction: tier.reviewFraction }, book);
  const storageGbPerMonth = (producedPerDay * 30 * workload.storedBytes) / 1024 ** 3;

  return {
    tier,
    approvedPerDay,
    startedPerDay,
    reviewedPerDay,
    renderCpuHoursPerDay: renderCpuSecondsPerDay / 3600,
    renderNodes,
    workerReplicas,
    reviewers,
    qaLeads,
    opsEngineers,
    storageGbPerMonth,
    costPerDayUsd: unit.perApprovedUsd * approvedPerDay,
    costPerApprovedUsd: unit.perApprovedUsd,
    costBreakdownPerApproved: unit.breakdown,
  };
}
