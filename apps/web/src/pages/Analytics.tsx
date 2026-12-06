import { useState } from 'react';
import type { Grouping, StageHealth, ThroughputDay } from '../api.ts';
import { BarList, Spark, StackedColumns } from '../charts.tsx';
import { Empty, ErrorNote, Failure, PageHead, Skeleton, Stat } from '../components.tsx';
import { COST_LABEL, compact, count, money, percent, STAGE_LABEL, seconds } from '../format.ts';
import { useProfitability, useSummary, useTemplateName, useThroughput } from '../queries.ts';

const DAYS = 21;
const GROUPINGS: { id: Grouping; label: string }[] = [
  { id: 'product', label: 'Product' },
  { id: 'template', label: 'Template' },
  { id: 'campaign', label: 'Campaign' },
  { id: 'brand', label: 'Brand' },
];
const PIPELINE_STAGES = ['script', 'source', 'compliance', 'render', 'caption', 'qc', 'publish'];

const dayLabel = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

export function Analytics() {
  const summary = useSummary();
  const days = useThroughput(DAYS);
  const s = summary.data;
  const published = s?.items.byState.published ?? 0;
  const reviewShare = s
    ? (s.cost.byKind.find((k) => k.name === 'review')?.amount ?? 0) / (s.cost.totalUsd || 1)
    : 0;
  const trend = (value: (day: ThroughputDay) => number) => days.data?.map(value) ?? [];

  if (summary.isError && !s) {
    return (
      <div className="page">
        <PageHead eyebrow="Measure" title="Analytics" />
        <Failure title="Analytics did not load" error={summary.error} onRetry={() => summary.refetch()} />
      </div>
    );
  }

  return (
    <div className="page page-wide analytics">
      <PageHead
        eyebrow="Measure"
        title="Analytics"
        lede="What each approved video costs, what it earns once commission settles, and where the pipeline loses time."
      />
      <ErrorNote error={days.error} />

      <dl className="stats">
        <Stat
          label="Cost per approved video"
          value={money(s?.cost.perApprovedUsd ?? null, 3)}
          note={s ? `${money(s.cost.totalUsd)} spent in total` : undefined}
          loading={summary.isPending}
        />
        <Stat
          label="Settled commission"
          value={money(s?.revenue.settled ?? null, 0)}
          note={<Spark label="Settled commission per day" values={trend((d) => d.settledUsd)} />}
          loading={summary.isPending}
        />
        <Stat
          label="Profit after cost"
          value={money(s?.revenue.profitUsd ?? null, 0)}
          note={s ? `${compact(s.revenue.views)} views drove it` : undefined}
          tone="ok"
          loading={summary.isPending}
        />
        <Stat
          label="Settled per video"
          value={s && published ? money(s.revenue.settled / published) : '-'}
          note={s ? `${count(published)} videos published` : undefined}
          loading={summary.isPending}
        />
        <Stat
          label="Approval rate"
          value={percent(s?.quality.approvalRate)}
          note={<Spark label="Videos approved per day" values={trend((d) => d.approved)} />}
          loading={summary.isPending}
        />
      </dl>

      <div className="analytics-grid">
        <section className="panel span-2">
          <header className="panel-title">
            <h2>Videos reviewed per day</h2>
            <p>Last {DAYS} days. Hover a day for cost and settled commission.</p>
          </header>
          {days.data ? (
            <>
              <StackedColumns<ThroughputDay>
                label={`Approved and rejected videos per day, last ${DAYS} days`}
                rows={days.data}
                x={(d) => dayLabel(d.day)}
                series={[
                  {
                    key: 'approved',
                    label: 'Approved',
                    color: 'var(--c-approved)',
                    value: (d) => d.approved,
                  },
                  {
                    key: 'rejected',
                    label: 'Rejected',
                    color: 'var(--c-rejected)',
                    value: (d) => d.rejected,
                  },
                ]}
                tip={(d) => (
                  <>
                    <b>{dayLabel(d.day)}</b>
                    <span>
                      {d.approved} approved, {d.rejected} rejected
                    </span>
                    <span>{d.published} published</span>
                    <span>
                      {money(d.costUsd)} cost, {money(d.settledUsd)} settled
                    </span>
                  </>
                )}
              />
              <details className="table-view">
                <summary>Show as a table</summary>
                <div className="table-wrap">
                  <table className="table compact">
                    <thead>
                      <tr>
                        <th>Day</th>
                        <th>Approved</th>
                        <th>Rejected</th>
                        <th>Published</th>
                        <th>Cost</th>
                        <th>Settled</th>
                      </tr>
                    </thead>
                    <tbody>
                      {days.data.map((d) => (
                        <tr key={d.day}>
                          <td>{dayLabel(d.day)}</td>
                          <td>{d.approved}</td>
                          <td>{d.rejected}</td>
                          <td>{d.published}</td>
                          <td>{money(d.costUsd)}</td>
                          <td>{money(d.settledUsd)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            </>
          ) : (
            <Skeleton width="100%" height={240} radius={10} />
          )}
        </section>

        <section className="panel">
          <header className="panel-title">
            <h2>From views to orders</h2>
            <p>Sandbox channels report synthetic metrics.</p>
          </header>
          {s ? (
            <ol className="funnel">
              <li>
                <strong>{compact(s.revenue.views)}</strong>
                <span>views</span>
              </li>
              <li>
                <strong>{compact(s.revenue.clicks)}</strong>
                <span>product clicks</span>
                <em>{percent(s.revenue.ctr, 1)} of views</em>
              </li>
              <li>
                <strong>{count(s.revenue.orders)}</strong>
                <span>orders</span>
                <em>{percent(s.revenue.conversion, 1)} of clicks</em>
              </li>
              <li>
                <strong>{money(s.revenue.gmv, 0)}</strong>
                <span>sales</span>
                <em>{money(s.revenue.settled, 0)} commission settled</em>
              </li>
            </ol>
          ) : (
            <Skeleton width="100%" height={220} radius={10} />
          )}
        </section>

        <section className="panel">
          <header className="panel-title">
            <h2>Where the money goes</h2>
            <p>
              {s
                ? `Production cost so far, ${money(s.cost.totalUsd)}. Human review is ${percent(reviewShare)} of it.`
                : 'Production cost so far, by what it was spent on.'}
            </p>
          </header>
          {s ? (
            <BarList
              label="Production cost by kind"
              rows={s.cost.byKind.map((k) => ({
                key: k.name,
                label: COST_LABEL[k.name] ?? k.name,
                value: k.amount,
                display: money(k.amount),
              }))}
            />
          ) : (
            <Skeleton width="100%" height={220} radius={10} />
          )}
          {s ? (
            <p className="footnote">
              {percent(s.cost.estimatedShare)} of this is estimated from the price book (render time, storage,
              review time); the rest is billed usage.
            </p>
          ) : null}
        </section>

        <section className="panel span-2">
          <header className="panel-title">
            <h2>Stage health</h2>
            <p>Share of attempts that failed and were retried, with p95 time and videos out of retries.</p>
          </header>
          {s ? <StageTable stages={s.stages} /> : <Skeleton width="100%" height={260} radius={10} />}
        </section>
      </div>

      <Profitability />
    </div>
  );
}

function StageTable({ stages }: { stages: StageHealth[] }) {
  const ordered = PIPELINE_STAGES.map((id) => stages.find((s) => s.stage === id)).filter(
    (s): s is StageHealth => Boolean(s),
  );
  const max = Math.max(...ordered.map((s) => s.failureRate), 0.01);
  return (
    <div className="table-wrap">
      <table className="table stage-table">
        <thead>
          <tr>
            <th>Stage</th>
            <th className="wide">Retried</th>
            <th>p95</th>
            <th>Attempts</th>
            <th>Out of retries</th>
          </tr>
        </thead>
        <tbody>
          {ordered.map((s) => (
            <tr key={s.stage} data-tone={s.stage === 'publish' ? 'done' : s.stage}>
              <td>
                <span className="stage-name">
                  <i aria-hidden="true" />
                  {STAGE_LABEL[s.stage] ?? s.stage}
                </span>
              </td>
              <td>
                <span className="inline-bar">
                  <span className="bar-track" aria-hidden="true">
                    <span style={{ width: `${Math.max(1.5, (s.failureRate / max) * 100)}%` }} />
                  </span>
                  {percent(s.failureRate, 1)}
                </span>
              </td>
              <td>{s.p95Ms ? seconds(s.p95Ms) : '-'}</td>
              <td>{count(s.attempts)}</td>
              <td>{s.deadLetters}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Profitability() {
  const [by, setBy] = useState<Grouping>('product');
  const rows = useProfitability(by);
  const templateName = useTemplateName();
  const max = Math.max(...(rows.data ?? []).map((r) => Math.abs(r.profitUsd)), 1);
  return (
    <section className="section">
      <div className="section-head">
        <h2>Profit by {by}</h2>
        <fieldset className="segmented" aria-label="Group profit by">
          {GROUPINGS.map((g) => (
            <button key={g.id} type="button" aria-pressed={by === g.id} onClick={() => setBy(g.id)}>
              {g.label}
            </button>
          ))}
        </fieldset>
      </div>
      {rows.isError && !rows.data ? (
        <Failure error={rows.error} onRetry={() => rows.refetch()} />
      ) : rows.isPending ? (
        <Skeleton width="100%" height={280} radius={14} />
      ) : rows.data.length === 0 ? (
        <Empty title="No videos to compare yet" icon="analytics">
          <p>Profit shows up once videos are published and commission settles.</p>
        </Empty>
      ) : (
        <div className="table-wrap">
          <table className="table profit-table">
            <thead>
              <tr>
                <th>{GROUPINGS.find((g) => g.id === by)?.label}</th>
                <th>Videos</th>
                <th>Approved</th>
                <th>Cost per approved</th>
                <th>Views</th>
                <th>Orders</th>
                <th>Settled</th>
                <th className="wide">Profit</th>
              </tr>
            </thead>
            <tbody>
              {rows.data.map((r) => (
                <tr key={r.key}>
                  <td>{by === 'template' ? templateName(r.label) : r.label}</td>
                  <td>{count(r.items)}</td>
                  <td>{count(r.approved)}</td>
                  <td>{money(r.costPerApprovedUsd, 3)}</td>
                  <td>{compact(r.views)}</td>
                  <td>{count(r.orders)}</td>
                  <td>{money(r.settledUsd)}</td>
                  <td>
                    <span className="inline-bar" data-negative={r.profitUsd < 0 || undefined}>
                      <span className="bar-track" aria-hidden="true">
                        <span style={{ width: `${Math.max(1.5, (Math.abs(r.profitUsd) / max) * 100)}%` }} />
                      </span>
                      {money(r.profitUsd)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
