import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router';
import { type ItemSummary, post } from '../api.ts';
import { ErrorNote, Frame, PageHead } from '../components.tsx';
import { ago, count, LANES, money, seconds } from '../format.ts';
import { useBatch, useItems, useProducts, useSummary, useTemplateName } from '../queries.ts';

const ACTIVE = 'script,source,compliance,render,caption,qc,review,approved,scheduled,failed';
const PUBLISHED_SHOWN = 12;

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
  const inProduction = (active.data ?? []).filter(
    (i) => !['review', 'approved', 'scheduled', 'failed'].includes(i.state),
  ).length;
  const waiting = byLane(['review']).length;

  return (
    <div className="page page-wide">
      <PageHead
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
          New batch
        </Link>
      </PageHead>

      <dl className="stat-strip">
        <div>
          <dt>In production</dt>
          <dd>{count(inProduction)}</dd>
        </div>
        <div>
          <dt>Waiting for review</dt>
          <dd>{waiting > 0 ? <Link to="/review">{count(waiting)}</Link> : '0'}</dd>
        </div>
        <div>
          <dt>Published, all time</dt>
          <dd>{count(summary.data?.items.byState.published ?? 0)}</dd>
        </div>
        <div>
          <dt>Cost per approved video</dt>
          <dd>{money(summary.data?.cost.perApprovedUsd ?? null, 3)}</dd>
        </div>
        <div>
          <dt>Approval rate</dt>
          <dd>
            {summary.data?.quality.approvalRate == null
              ? '-'
              : `${Math.round(summary.data.quality.approvalRate * 100)}%`}
          </dd>
        </div>
      </dl>

      <ErrorNote error={active.error} />

      <div className="board">
        {LANES.map((lane) => {
          const laneItems = byLane(lane.states);
          // Work lanes are first in, first out; the published lane shows the newest first.
          const shown =
            lane.id === 'published' ? laneItems.slice(batchId ? 0 : -PUBLISHED_SHOWN).reverse() : laneItems;
          const stats = health.get(lane.id);
          return (
            <section key={lane.id} className="lane" data-tone={lane.tone} aria-label={lane.label}>
              <header>
                <h2>{lane.label}</h2>
                <span className="lane-count">
                  {lane.id === 'published' && !batchId ? '' : laneItems.length}
                </span>
                {stats ? (
                  <p className="lane-meta">
                    p95 {seconds(stats.p95Ms)}, {Math.round(stats.failureRate * 100)}% retried
                  </p>
                ) : (
                  <p className="lane-meta">
                    {lane.id === 'review'
                      ? 'Riskiest first in the queue'
                      : lane.id === 'published'
                        ? 'Latest'
                        : 'Waiting on a time slot'}
                  </p>
                )}
              </header>
              <ol>
                {shown.map((item) => (
                  <Card
                    key={item.id}
                    item={item}
                    heroKey={heroes.get(item.productId) ?? null}
                    tone={lane.tone}
                  />
                ))}
                {shown.length === 0 ? <li className="lane-empty">Nothing here</li> : null}
              </ol>
            </section>
          );
        })}
        {failed.length > 0 ? <FailedLane items={failed} heroes={heroes} /> : null}
      </div>
    </div>
  );
}

function Card({ item, heroKey, tone }: { item: ItemSummary; heroKey: string | null; tone: string }) {
  const templateName = useTemplateName();
  const to = item.state === 'review' ? `/review/${item.id}` : `/items/${item.id}`;
  return (
    <li className="card">
      <Link to={to}>
        <Frame thumbnailKey={item.thumbnailKey} fallbackKey={heroKey} tone={tone} alt="" />
        <div className="card-body">
          <strong>{item.product.title}</strong>
          <span className="brand-line">
            <i style={{ background: item.brand.accentColor }} />
            {item.brand.name}
          </span>
          <span className="card-meta">
            {templateName(item.templateId)}, {ago(item.updatedAt)}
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
        <h2>Failed</h2>
        <span className="lane-count">{items.length}</span>
        <p className="lane-meta">Out of retries, kept in the dead-letter table</p>
      </header>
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
              Retry
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}
