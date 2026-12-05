import { costPerApproved } from '@aca/core';
import type { Db } from '@aca/db';
import { type SQL, sql } from 'drizzle-orm';

/**
 * Read models for the analytics page. Plain SQL: these are aggregates over the ledger,
 * reviews, publications and metric snapshots (ARCHITECTURE.md section 4).
 */
async function rows<T>(db: Db, query: SQL): Promise<T[]> {
  return (await db.execute(query)) as unknown as T[];
}

const APPROVED_STATES = sql`('approved', 'scheduled', 'published')`;

export async function summary(db: Db) {
  const [states, costs, stages, revenue] = await Promise.all([
    rows<{ state: string; count: number }>(
      db,
      sql`select state, count(*)::int as count from content_items group by state`,
    ),
    rows<{ kind: string; stage: string; amount: number; estimated: boolean }>(
      db,
      sql`select kind, stage, sum(amount_usd)::float8 as amount, bool_and(estimated) as estimated from cost_entries group by kind, stage`,
    ),
    stageHealth(db),
    rows<{ views: number; clicks: number; orders: number; gmv: number; commission: number; settled: number }>(
      db,
      sql`select coalesce(sum(views),0)::int as views, coalesce(sum(clicks),0)::int as clicks, coalesce(sum(orders),0)::int as orders,
        coalesce(sum(gmv_cents),0)::float8/100 as gmv, coalesce(sum(commission_cents),0)::float8/100 as commission,
        coalesce(sum(settled_commission_cents),0)::float8/100 as settled from metric_snapshots`,
    ),
  ]);
  const byState = Object.fromEntries(states.map((row) => [row.state, row.count]));
  const approved = (byState.approved ?? 0) + (byState.scheduled ?? 0) + (byState.published ?? 0);
  const totalCost = costs.reduce((sum, row) => sum + row.amount, 0);
  const sumBy = (key: 'kind' | 'stage') =>
    Object.entries(
      costs.reduce<Record<string, number>>((acc, row) => {
        acc[row[key]] = (acc[row[key]] ?? 0) + row.amount;
        return acc;
      }, {}),
    )
      .map(([name, amount]) => ({ name, amount }))
      .sort((a, b) => b.amount - a.amount);
  const money = revenue[0]!;
  const reviewed = approved + (byState.rejected ?? 0);
  return {
    items: { total: states.reduce((sum, row) => sum + row.count, 0), byState, approved },
    cost: {
      totalUsd: totalCost,
      perApprovedUsd: costPerApproved(totalCost, approved),
      byKind: sumBy('kind'),
      byStage: sumBy('stage'),
      estimatedShare: totalCost
        ? costs.filter((row) => row.estimated).reduce((s, r) => s + r.amount, 0) / totalCost
        : 0,
    },
    quality: {
      approvalRate: reviewed ? approved / reviewed : null,
      pipelineFailureRate:
        byState.failed && byState.failed + reviewed ? byState.failed / (byState.failed + reviewed) : 0,
    },
    stages,
    revenue: {
      ...money,
      ctr: money.views ? money.clicks / money.views : null,
      conversion: money.clicks ? money.orders / money.clicks : null,
      profitUsd: money.settled - totalCost,
    },
  };
}

export function stageHealth(db: Db) {
  return rows<{
    stage: string;
    attempts: number;
    failed: number;
    failureRate: number;
    avgMs: number;
    p95Ms: number;
    deadLetters: number;
  }>(
    db,
    sql`select r.stage, count(*)::int as attempts, count(*) filter (where r.status = 'failed')::int as failed,
      (count(*) filter (where r.status = 'failed'))::float8 / greatest(count(*), 1) as "failureRate",
      coalesce(avg(r.duration_ms) filter (where r.status = 'succeeded'), 0)::int as "avgMs",
      coalesce(percentile_cont(0.95) within group (order by r.duration_ms) filter (where r.status = 'succeeded'), 0)::int as "p95Ms",
      (select count(*)::int from dead_letters d where d.queue = r.stage) as "deadLetters"
      from stage_runs r group by r.stage`,
  );
}

export function throughput(db: Db, days: number) {
  return rows<{
    day: string;
    created: number;
    approved: number;
    rejected: number;
    published: number;
    costUsd: number;
    settledUsd: number;
  }>(
    db,
    sql`with days as (select generate_series(current_date - ${days - 1}::int, current_date, interval '1 day')::date as day)
      select to_char(d.day, 'YYYY-MM-DD') as day,
        (select count(*)::int from content_items i where i.created_at::date = d.day) as created,
        (select count(*)::int from reviews r where r.created_at::date = d.day and r.decision in ('approve', 'auto_approve')) as approved,
        (select count(*)::int from reviews r where r.created_at::date = d.day and r.decision = 'reject') as rejected,
        (select count(*)::int from publications p where p.published_at::date = d.day) as published,
        (select coalesce(sum(amount_usd), 0)::float8 from cost_entries c where c.created_at::date = d.day) as "costUsd",
        (select coalesce(sum(settled_commission_cents), 0)::float8 / 100 from metric_snapshots m where m.day = d.day) as "settledUsd"
      from days d order by d.day`,
  );
}

const GROUPINGS = {
  product: { key: sql`p.id::text`, label: sql`p.title` },
  template: { key: sql`i.template_id`, label: sql`i.template_id` },
  campaign: { key: sql`coalesce(c.id::text, 'none')`, label: sql`coalesce(c.name, 'No campaign')` },
  brand: { key: sql`br.id::text`, label: sql`br.name` },
} as const;
export type Grouping = keyof typeof GROUPINGS;

export function profitability(db: Db, by: Grouping) {
  const group = GROUPINGS[by];
  return rows<{
    key: string;
    label: string;
    items: number;
    approved: number;
    published: number;
    costUsd: number;
    views: number;
    orders: number;
    settledUsd: number;
    profitUsd: number;
    costPerApprovedUsd: number | null;
  }>(
    db,
    sql`with item_cost as (select item_id, sum(amount_usd) as cost from cost_entries group by item_id),
      item_revenue as (
        select pub.item_id, sum(m.views) as views, sum(m.orders) as orders, sum(m.settled_commission_cents) as settled
        from metric_snapshots m join publications pub on pub.id = m.publication_id group by pub.item_id)
      select ${group.key} as key, ${group.label} as label,
        count(*)::int as items,
        count(*) filter (where i.state in ${APPROVED_STATES})::int as approved,
        count(*) filter (where i.state = 'published')::int as published,
        coalesce(sum(ic.cost), 0)::float8 as "costUsd",
        coalesce(sum(ir.views), 0)::int as views,
        coalesce(sum(ir.orders), 0)::int as orders,
        coalesce(sum(ir.settled), 0)::float8 / 100 as "settledUsd",
        (coalesce(sum(ir.settled), 0)::float8 / 100 - coalesce(sum(ic.cost), 0))::float8 as "profitUsd",
        (coalesce(sum(ic.cost), 0) / nullif(count(*) filter (where i.state in ${APPROVED_STATES}), 0))::float8 as "costPerApprovedUsd"
      from content_items i
      join products p on p.id = i.product_id
      join brands br on br.id = p.brand_id
      join batches b on b.id = i.batch_id
      left join campaigns c on c.id = b.campaign_id
      left join item_cost ic on ic.item_id = i.id
      left join item_revenue ir on ir.item_id = i.id
      group by 1, 2 order by "profitUsd" desc`,
  );
}
