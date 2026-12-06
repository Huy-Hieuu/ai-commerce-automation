import { DEFAULT_CAPACITY_ASSUMPTIONS as A, planCapacity, TIER_POLICIES } from '@aca/core';
import { useId, useMemo, useState } from 'react';
import { BarList, niceCeiling } from '../charts.tsx';
import { PageHead } from '../components.tsx';
import { COST_LABEL, count, money, STAGE_LABEL } from '../format.ts';

/** The slider moves on a log scale: equal steps from 100 to 1,000 and from 1,000 to 10,000. */
const MIN = 100;
const MAX = 10_000;
const PRESETS = [100, 1_000, 10_000];
const toTarget = (position: number) => roundTarget(MIN * (MAX / MIN) ** position);
const toPosition = (target: number) => Math.log(target / MIN) / Math.log(MAX / MIN);

function roundTarget(value: number): number {
  const step = value < 1_000 ? 10 : value < 5_000 ? 50 : 100;
  return Math.round(value / step) * step;
}

/** Points for the cost curve, computed once. */
const CURVE = Array.from({ length: 61 }, (_, i) => {
  const target = toTarget(i / 60);
  return { target, cost: planCapacity(target).costPerApprovedUsd };
});

export function Capacity() {
  const [target, setTarget] = useState(1_000);
  const sliderId = useId();
  const plan = useMemo(() => planCapacity(target), [target]);
  const replicas = Object.entries(plan.workerReplicas);
  const people = plan.reviewers + plan.qaLeads + plan.opsEngineers;
  const breakdown = Object.entries(plan.costBreakdownPerApproved).sort((a, b) => b[1] - a[1]);

  return (
    <div className="page page-wide capacity">
      <PageHead
        eyebrow="Measure"
        title="Capacity planner"
        lede="What a daily target of approved videos takes in machines, people, and money. Same price book as the cost ledger. Every number here is an estimate."
      />

      <section className="target" aria-label="Daily target">
        <div className="target-number">
          <output htmlFor={sliderId}>{count(target)}</output>
          <span>approved videos a day</span>
        </div>
        <div className="target-control">
          <input
            id={sliderId}
            type="range"
            min={0}
            max={1}
            step={0.005}
            value={toPosition(target)}
            onChange={(e) => setTarget(toTarget(Number(e.target.value)))}
            aria-label="Approved videos per day"
            aria-valuetext={`${count(target)} approved videos a day`}
          />
          <div className="target-presets">
            {PRESETS.map((p) => (
              <button key={p} type="button" aria-pressed={target === p} onClick={() => setTarget(p)}>
                {count(p)}
              </button>
            ))}
          </div>
        </div>
      </section>

      <ol className="tiers" aria-label="Operating tiers">
        {TIER_POLICIES.map((tier) => (
          <li key={tier.tier} aria-current={tier.tier === plan.tier.tier || undefined}>
            <strong>{tier.label.split(' - ')[0]}</strong>
            <span>{tier.label.split(' - ')[1]}</span>
          </li>
        ))}
      </ol>

      <div className="capacity-grid">
        <section className="panel">
          <header className="panel-title">
            <h2>Machines</h2>
            <p>
              Produced over a {A.productionWindowHours}-hour window at {Math.round(A.utilisation * 100)}%
              utilisation, leaving room for retries and peaks.
            </p>
          </header>
          <dl className="figures">
            <div>
              <dt>Render nodes</dt>
              <dd>{plan.renderNodes}</dd>
              <small>
                {A.renderNodeVcpus} vCPU each, {Math.round(plan.renderCpuHoursPerDay)} CPU-hours a day
              </small>
            </div>
            <div>
              <dt>Videos started</dt>
              <dd>{count(Math.round(plan.startedPerDay))}</dd>
              <small>a day, to end with {count(target)} approved</small>
            </div>
            <div>
              <dt>Storage</dt>
              <dd>{count(Math.round(plan.storageGbPerMonth))} GB</dd>
              <small>added each month</small>
            </div>
          </dl>
          <h3>Worker replicas per stage</h3>
          <BarList
            label="Worker replicas per stage"
            rows={replicas.map(([stage, n]) => ({
              key: stage,
              label: STAGE_LABEL[stage] ?? stage,
              value: n,
              display: String(n),
              tone: stage,
            }))}
          />
        </section>

        <section className="panel">
          <header className="panel-title">
            <h2>People</h2>
            <p>{plan.tier.review}.</p>
          </header>
          <dl className="figures">
            <div>
              <dt>Reviewers</dt>
              <dd>{plan.reviewers}</dd>
              <small>
                {count(Math.round(plan.reviewedPerDay))} videos reviewed a day, {A.reviewerProductiveHours}{' '}
                productive hours each
              </small>
            </div>
            <div>
              <dt>QA leads</dt>
              <dd>{plan.qaLeads}</dd>
              <small>one per {A.reviewersPerLead} reviewers, run calibration</small>
            </div>
            <div>
              <dt>Ops engineers</dt>
              <dd>{plan.opsEngineers}</dd>
              <small>on call for the pipeline</small>
            </div>
          </dl>
          <p className="headcount">
            {people} {people === 1 ? 'person' : 'people'} in total.
          </p>
        </section>

        <section className="panel">
          <header className="panel-title">
            <h2>Money</h2>
            <p>Includes waste: failed and rejected videos are paid for too.</p>
          </header>
          <dl className="figures">
            <div>
              <dt>Per approved video</dt>
              <dd>{money(plan.costPerApprovedUsd, 3)}</dd>
            </div>
            <div>
              <dt>Per day</dt>
              <dd>{money(plan.costPerDayUsd, 0)}</dd>
            </div>
            <div>
              <dt>Per month</dt>
              <dd>{money(plan.costPerDayUsd * 30, 0)}</dd>
            </div>
          </dl>
          <h3>One approved video, by cost</h3>
          <BarList
            label="Cost of one approved video by kind"
            rows={breakdown.map(([kind, usd]) => ({
              key: kind,
              label: COST_LABEL[kind] ?? kind,
              value: usd,
              display: money(usd, 3),
            }))}
          />
        </section>

        <section className="panel span-3 curve-panel">
          <header className="panel-title">
            <h2>Cost per approved video as volume grows</h2>
            <p>
              Models and machines are priced per use, so more volume alone does not make a video cheaper. The
              drop above 2,000 a day comes from the review policy: humans check every high-risk video and a
              sample of the rest.
            </p>
          </header>
          <CostCurve target={target} />
        </section>

        <section className="panel span-3">
          <header className="panel-title">
            <h2>What runs at this tier</h2>
          </header>
          <div className="tier-detail">
            <p>
              <b>Topology.</b> {plan.tier.topology}.
            </p>
            <ul>
              {plan.tier.controls.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}

const W = 960;
const H = 220;
const PAD = { left: 56, right: 40, top: 16, bottom: 34 };

/** One series, log x axis. Hover anywhere on the plot for the value at that volume. */
function CostCurve({ target }: { target: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const maxCost = niceCeiling(Math.max(...CURVE.map((p) => p.cost)) * 1.1);
  const x = (t: number) => PAD.left + toPosition(t) * (W - PAD.left - PAD.right);
  const y = (c: number) => PAD.top + (1 - c / maxCost) * (H - PAD.top - PAD.bottom);
  const path = CURVE.map((p, i) => `${i ? 'L' : 'M'}${x(p.target).toFixed(1)},${y(p.cost).toFixed(1)}`).join(
    '',
  );
  const shown = hover ?? target;
  const shownCost = planCapacity(shown).costPerApprovedUsd;
  const yTicks = [0, maxCost / 2, maxCost];

  return (
    <svg
      className="curve"
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`Cost per approved video from ${money(CURVE[0]!.cost, 3)} at 100 a day to ${money(CURVE.at(-1)!.cost, 3)} at 10,000 a day`}
      onPointerMove={(e) => {
        const box = e.currentTarget.getBoundingClientRect();
        const position = ((e.clientX - box.left) / box.width) * W;
        const ratio = (position - PAD.left) / (W - PAD.left - PAD.right);
        setHover(ratio >= 0 && ratio <= 1 ? toTarget(ratio) : null);
      }}
      onPointerLeave={() => setHover(null)}
    >
      {yTicks.map((v) => (
        <g key={v} className="curve-grid">
          <line x1={PAD.left} x2={W - PAD.right} y1={y(v)} y2={y(v)} />
          <text x={PAD.left - 10} y={y(v) + 4} textAnchor="end">
            {money(v)}
          </text>
        </g>
      ))}
      {[100, 200, 1_000, 2_000, 10_000].map((t) => (
        <text key={t} className="curve-x" x={x(t)} y={H - 10} textAnchor="middle">
          {count(t)}
        </text>
      ))}
      <path d={path} className="curve-line" />
      <line className="curve-cursor" x1={x(shown)} x2={x(shown)} y1={PAD.top} y2={H - PAD.bottom} />
      <circle className="curve-dot" cx={x(shown)} cy={y(shownCost)} r={6} />
      <text
        className="curve-label"
        x={Math.min(x(shown) + 12, W - 150)}
        y={Math.max(y(shownCost) - 14, PAD.top + 12)}
      >
        {count(shown)} a day: {money(shownCost, 3)}
      </text>
    </svg>
  );
}
