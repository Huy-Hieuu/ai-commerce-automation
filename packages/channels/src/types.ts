import type { ChannelKind } from '@aca/core';

export interface PublishRequest {
  publicationId: string;
  channel: { id: string; kind: ChannelKind; name: string };
  item: {
    id: string;
    caption: string;
    hashtags: string[];
    durationSec: number;
    videoKey: string;
    thumbnailKey: string;
    captionsKey: string;
  };
  product: { sku: string; title: string; affiliateUrl: string | null };
}

export interface PublishResult {
  externalId: string;
  externalUrl: string;
}

export interface MetricsRequest {
  publicationId: string;
  publishedAt: Date;
  /** Day to report, YYYY-MM-DD. */
  day: string;
  priceCents: number;
  commissionRate: number;
}

export interface DailyMetrics {
  views: number;
  clicks: number;
  orders: number;
  gmvCents: number;
  commissionCents: number;
  /** Commission the channel has confirmed (after the return window). Only this counts as revenue. */
  settledCommissionCents: number;
  synthetic: boolean;
}

/** One adapter per sales channel (ADR 007). */
export interface ChannelAdapter {
  readonly kind: ChannelKind;
  publish(request: PublishRequest, signal?: AbortSignal): Promise<PublishResult>;
  dailyMetrics(request: MetricsRequest): Promise<DailyMetrics>;
}

/** The request can never succeed as is (rule violation); retrying is pointless. */
export class PublishRejectedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PublishRejectedError';
  }
}
