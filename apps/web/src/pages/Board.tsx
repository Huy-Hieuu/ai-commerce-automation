import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router';
import { type ItemSummary, post } from '../api.ts';
import {
  BrandLine,
  ErrorNote,
  Failure,
  Frame,
  PageHead,
  SignalStrip,
  Skeleton,
  Skeletons,
  Stat,
} from '../components.tsx';
import { ago, count, LANES, money, percent, seconds } from '../format.ts';
import { Icon } from '../icons.tsx';
import { useBatch, useItems, useProducts, useSummary, useTemplateName } from '../queries.ts';

const ACTIVE = 'script,source,compliance,render,caption,qc,review,approved,scheduled,failed';
const PUBLISHED_SHOWN = 12;
/** Stages a machine is working on, as opposed to videos waiting on a person or a time slot. */
const MACHINE_STAGES = ['script', 'source', 'compliance', 'render', 'caption', 'qc'];
/** How many placeholder cards each lane shows while the board loads, so it does not look uniform. */
const LOADING_CARDS = [1, 2, 1, 3, 2, 1, 4, 1, 3];

const LANE_NOTE: Record<string, string> = {
  review: 'Riskiest first',
  scheduled: 'Waiting on a slot',
  published: 'Latest',
};

export function Board() {
  const [params, setParams] = useSearchParams();
  const batchId = params.get('batch');
  const active = useItems({ state: ACTIVE, limit: 500, batchId: batchId ?? undefined });
  const published = useItems({
    state: 'published',
    limit: batchId ? 500 : PUBLISHED_SHOWN,
    batchId: batchId ?? undefined,
  });
  const batch = useBatch(batchId);
  const products = useProducts();
  const summary = useSummary();

  const heroes = useMemo(() => new Map(products.data?.map((p) => [p.id, p.heroKey])), [products.data]);
  const health = useMemo(() => new Map(summary.data?.stages.map((s) => [s.stage, s])), [summary.data]);
  const items = [...(active.data ?? []), ...(published.data ?? [])];
  const byLane = (states: string[]) =>
    items
      .filter((item) => states.includes(item.state))
      .sort((a, b) => a.updatedAt.localeCompare(b.updatedAt));
  const failed = byLane(['failed']);
  const inProduction = byLane(MACHINE_STAGES).length;
  const waiting = byLane(['review']).length;
  const s = summary.data;
  const loading = active.isPending;

  const signals = LANES.filter((lane) => lane.id !== 'published').map((lane) => ({
    key: lane.id,
    label: lane.label,
    tone: lane.tone,
    value: byLane(lane.states).length,
  }));

  return (
    <div className="page page-wide board-page">
      <PageHead
        eyebrow="Production"
        title="Production board"
        lede={
          batchId && batch.data ? (
            <>
              Showing <b>{batch.data.name}</b>.{' '}
              <button type="button" className="link" onClick={() => setParams({})}>
                Show everything
              </button>
            </>
          ) : (
            'Every video in flight, from script to published. Updates live.'
          )
        }
      >
        <Link className="button primary" to="/batches/new">
          <Icon name="plus" size={16} />
          New batch
        </Link>
      </PageHead>

      <dl className="stats">
        <Stat
          label="In production"
          value={count(inProduction)}
          note={inProduction ? 'on the machines now' : 'machines are idle'}
          loading={loading}
        />
        <Stat
          label="Waiting for review"
          value={waiting > 0 ? <Link to="/review">{count(waiting)}</Link> : '0'}
          note={waiting ? 'a person decides each one' : 'the queue is clear'}
          loading={loading}
        />
        <Stat
          label="Published, all time"
          value={count(s?.items.byState.published ?? 0)}
          note={s ? `of ${count(s.items.total)} videos started` : undefined}
          loading={summary.isPending}
        />
        <Stat
          label="Cost per approved video"
          value={money(s?.cost.perApprovedUsd ?? null, 3)}
          note="models, render and review"
          loading={summary.isPending}
        />
        <Stat
          label="Approval rate"
          value={percent(s?.quality.approvalRate)}
          note="of reviewed videos"
          loading={summary.isPending}
        />
      </dl>

      {active.isError && !active.data ? (
        <Failure title="The board did not load" error={active.error} onRetry={() => active.refetch()} />
      ) : (
        <>
          <ErrorNote error={active.error} />
          <SignalStrip label="Videos per stage" signals={signals} />
          <div className="board">
            {LANES.map((lane, laneIndex) => {
              const laneItems = byLane(lane.states);
              // Work lanes are first in, first out; the published lane shows the newest first.
              const shown =
                lane.id === 'published'
                  ? laneItems.slice(batchId ? 0 : -PUBLISHED_SHOWN).reverse()
                  : laneItems;
              const stats = health.get(lane.id);
              return (
                <section
                  key={lane.id}
                  className="lane"
                  data-tone={lane.tone}
                  data-folded={(!loading && laneItems.length === 0) || undefined}
                  aria-label={lane.label}
                >
                  <header>
                    <h2>
                      <i aria-hidden="true" />
                      {lane.label}
                    </h2>
                    <span className="lane-count">
                      {lane.id === 'published' && !batchId
                        ? count(s?.items.byState.published ?? laneItems.length)
                        : loading
                          ? ''
                          : laneItems.length}
                    </span>
                    <p className="lane-meta">
                      {stats
                        ? `p95 ${seconds(stats.p95Ms)} · ${Math.round(stats.failureRate * 100)}% retried`
                        : LANE_NOTE[lane.id]}
                    </p>
                  </header>
                  <ol>
                    {loading ? (
                      <Skeletons count={LOADING_CARDS[laneIndex] ?? 1}>
                        {(i) => (
                          <li key={i} className="card card-loading">
                            <Skeleton width={40} height={71} radius={5} />
                            <div className="card-body">
                              <Skeleton width="80%" />
                              <Skeleton width="55%" height={11} />
                            </div>
                          </li>
                        )}
                      </Skeletons>
                    ) : (
                      shown.map((item) => (
                        <Card
                          key={item.id}
                          item={item}
                          heroKey={heroes.get(item.productId) ?? null}
                          tone={lane.tone}
                        />
                      ))
                    )}
                    {!loading && shown.length === 0 ? <li className="lane-empty">Nothing here</li> : null}
                  </ol>
                </section>
              );
            })}
            {failed.length > 0 ? <FailedLane items={failed} heroes={heroes} /> : null}
          </div>
        </>
      )}
    </div>
  );
}

function Card({ item, heroKey, tone }: { item: ItemSummary; heroKey: string | null; tone: string }) {
  const templateName = useTemplateName();
  const to = item.state === 'review' ? `/review/${item.id}` : `/items/${item.id}`;
  return (
    <li className="card" data-working={MACHINE_STAGES.includes(item.state) || undefined}>
      <Link to={to}>
        <Frame thumbnailKey={item.thumbnailKey} fallbackKey={heroKey} tone={tone} alt="" />
        <div className="card-body">
          <strong>{item.product.title}</strong>
          <BrandLine name={item.brand.name} color={item.brand.accentColor} />
          <span className="card-meta">
            {templateName(item.templateId)} · {ago(item.updatedAt)}
          </span>
        </div>
      </Link>
    </li>
  );
}

function FailedLane({ items, heroes }: { items: ItemSummary[]; heroes: Map<string, string | null> }) {
  const client = useQueryClient();
  const retry = useMutation({
    mutationFn: (id: string) => post(`/items/${id}/retry`, { actor: 'operator' }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['items'] }),
  });
  return (
    <section className="lane" data-tone="fail" aria-label="Failed">
      <header>
        <h2>
          <i aria-hidden="true" />
          Failed
        </h2>
        <span className="lane-count">{items.length}</span>
        <p className="lane-meta">Out of retries</p>
      </header>
      <ErrorNote error={retry.error} />
      <ol>
        {items.map((item) => (
          <li key={item.id} className="card card-failed">
            <Link to={`/items/${item.id}`}>
              <Frame
                thumbnailKey={item.thumbnailKey}
                fallbackKey={heroes.get(item.productId)}
                tone="fail"
                alt=""
              />
              <div className="card-body">
                <strong>{item.product.title}</strong>
                <span className="card-meta">Failed in {item.failure?.stage ?? 'pipeline'}</span>
              </div>
            </Link>
            <button
              type="button"
              className="button small"
              disabled={retry.isPending}
              onClick={() => retry.mutate(item.id)}
            >
              <Icon name="retry" size={14} />
              Retry
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}
