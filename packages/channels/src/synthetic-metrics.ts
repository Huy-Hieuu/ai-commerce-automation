import { unitHash } from '@aca/core';
import type { DailyMetrics, MetricsRequest } from './types.ts';

/** Days between an order and the channel settling its commission. */
export const SETTLEMENT_DAYS = 14;
/** Share of commission lost to returns and cancellations before settlement. */
export const RETURN_RATE = 0.08;

const DAY_MS = 86_400_000;

/**
 * Deterministic, plausible daily performance for sandbox channels: views decay after
 * publishing with a long tail; each publication gets its own quality, CTR and conversion.
 */
export function syntheticMetrics(request: MetricsRequest, reach: number): DailyMetrics {
  const dayIndex = Math.floor(
    (Date.parse(`${request.day}T00:00:00Z`) - startOfDay(request.publishedAt)) / DAY_MS,
  );
  if (dayIndex < 0) return empty();
  const sales = (index: number) => daySales(request, reach, index);
  const today = sales(dayIndex);
  const settledSource = dayIndex >= SETTLEMENT_DAYS ? sales(dayIndex - SETTLEMENT_DAYS) : null;
  return {
    ...today,
    settledCommissionCents: settledSource ? Math.round(settledSource.commissionCents * (1 - RETURN_RATE)) : 0,
    synthetic: true,
  };
}

function daySales(request: MetricsRequest, reach: number, dayIndex: number) {
  const h = (salt: string) => unitHash(`${request.publicationId}:${salt}`);
  const quality = 0.35 + h('quality') * 1.3;
  const decay = Math.exp(-dayIndex / 2.5) + 0.03;
  const jitter = 0.8 + unitHash(`${request.publicationId}:${dayIndex}:views`) * 0.4;
  const views = Math.round(reach * quality * decay * jitter);
  const ctr = 0.01 + h('ctr') * 0.022;
  const clicks = probabilisticRound(views * ctr, `${request.publicationId}:${dayIndex}:clicks`);
  const cvr = 0.025 + h('cvr') * 0.06;
  const orders = probabilisticRound(clicks * cvr, `${request.publicationId}:${dayIndex}:orders`);
  const gmvCents = orders * request.priceCents;
  return { views, clicks, orders, gmvCents, commissionCents: Math.round(gmvCents * request.commissionRate) };
}

function probabilisticRound(value: number, seed: string): number {
  const floor = Math.floor(value);
  return floor + (unitHash(seed) < value - floor ? 1 : 0);
}

function startOfDay(date: Date): number {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

function empty(): DailyMetrics {
  return {
    views: 0,
    clicks: 0,
    orders: 0,
    gmvCents: 0,
    commissionCents: 0,
    settledCommissionCents: 0,
    synthetic: true,
  };
}
