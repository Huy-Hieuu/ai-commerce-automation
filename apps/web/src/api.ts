import type { ChannelKind, ChannelRules, ItemState, Licence, Report, Script } from '@aca/core';

export type { Licence };

/** Thin fetch wrapper. The API is same-origin: Vite proxies /api in dev, nginx in Docker. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = init.body ? { 'content-type': 'application/json' } : {};
  const key = localStorage.getItem('apiKey');
  if (key) headers['x-api-key'] = key;
  const response = await fetch(`/api${path}`, { ...init, headers: { ...headers, ...init.headers } });
  const text = await response.text();
  const body = text ? JSON.parse(text) : undefined;
  if (!response.ok)
    throw new ApiError(response.status, body?.message ?? `Request failed (${response.status})`);
  return body as T;
}

export const post = <T>(path: string, body: unknown = {}) =>
  api<T>(path, { method: 'POST', body: JSON.stringify(body) });

export const fileUrl = (key: string) => `/api/files/${key}`;

export interface Brand {
  id: string;
  name: string;
  slug: string;
  accentColor: string;
}

export interface Product {
  id: string;
  brandId: string;
  sku: string;
  title: string;
  category: string;
  priceCents: number;
  compareAtCents: number | null;
  currency: string;
  description: string | null;
  features: string[];
  claims: { id: string; text: string }[];
  commissionRate: number;
  source: string;
  brand: { name: string; slug: string; accentColor: string };
  heroKey: string | null;
  items: number;
  published: number;
}

export interface Channel {
  id: string;
  kind: ChannelKind;
  name: string;
  sandbox: boolean;
  /** What the channel accepts. Compliance and QC check every video against these. */
  rules: ChannelRules;
}

export interface Template {
  id: string;
  name: string;
  description: string;
  tone: string;
}

export interface Campaign {
  id: string;
  name: string;
  brandId: string;
}

export interface Failure {
  stage: string;
  message: string;
  permanent: boolean;
  at: string;
}

interface ItemBase {
  id: string;
  batchId: string;
  productId: string;
  channelId: string;
  templateId: string;
  variant: number;
  state: ItemState;
  run: number;
  risk: number | null;
  reviewRoute: string | null;
  durationSec: number | null;
  failure: Failure | null;
  createdAt: string;
  updatedAt: string;
  actions: string[];
}

export interface ItemSummary extends ItemBase {
  hook: string | null;
  angle: string | null;
  thumbnailKey: string | null;
  videoKey: string | null;
  qcPassed: boolean | null;
  compliancePassed: boolean | null;
  product: { title: string; category: string; sku: string };
  brand: { name: string; accentColor: string };
  batch: { name: string };
  publishedTo: string | null;
  externalId: string | null;
}

export interface AuditEvent {
  id: string;
  action: string;
  fromState: string | null;
  toState: string | null;
  actor: string;
  data: Record<string, unknown> | null;
  createdAt: string;
}

export interface CostEntry {
  id: string;
  stage: string;
  kind: string;
  quantity: number;
  unit: string;
  amountUsd: number;
  estimated: boolean;
}

export interface Publication {
  id: string;
  channelId: string;
  status: string;
  scheduledAt: string | null;
  publishedAt: string | null;
  externalId: string | null;
  externalUrl: string | null;
  error: string | null;
}

export interface MediaAsset {
  id: string;
  kind: 'image' | 'audio' | 'video';
  role: string;
  title: string;
  storageKey: string;
  mime: string;
  durationSec: number | null;
  tags: string[];
  licence: Licence;
  createdAt: string;
}

export interface LibraryAsset extends MediaAsset {
  productTitle: string | null;
  uses: number;
  licenceStatus: Record<string, string[]>;
}

/** One spoken part of the video: the hook, a beat, or the call to action. */
export interface Segment {
  kind: 'hook' | 'beat' | 'cta';
  text: string;
  startSec: number;
  endSec: number;
}

export interface ItemDetail extends ItemBase {
  script: Script | null;
  scriptEdited: boolean;
  compliance: Report | null;
  qc: Report | null;
  outputs: {
    renderer?: 'hyperframes' | 'svg';
    videoKey?: string;
    thumbnailKey?: string;
    captionsKey?: string;
    cues?: { startSec: number; endSec: number; text: string }[];
    segments?: Segment[];
    bytes?: number;
  };
  product: Product;
  brand: Brand;
  channel: Channel;
  media: MediaAsset[];
  timeline: AuditEvent[];
  stageRuns: {
    id: string;
    stage: string;
    run: number;
    attempt: number;
    status: string;
    durationMs: number;
    error: string | null;
  }[];
  costs: CostEntry[];
  costTotalUsd: number;
  reviews: {
    decision: string;
    reviewer: string;
    reason: string | null;
    seconds: number;
    createdAt: string;
  }[];
  publications: Publication[];
}

export interface Batch {
  id: string;
  name: string;
  channelId: string;
  productIds: string[];
  variantsPerProduct: number;
  requestedBy: string;
  createdAt: string;
  progress: Partial<Record<ItemState, number>>;
}

export interface StageHealth {
  stage: string;
  attempts: number;
  failed: number;
  failureRate: number;
  avgMs: number;
  p95Ms: number;
  deadLetters: number;
}

export interface Summary {
  items: { total: number; byState: Partial<Record<ItemState, number>>; approved: number };
  cost: {
    totalUsd: number;
    perApprovedUsd: number | null;
    byKind: { name: string; amount: number }[];
    estimatedShare: number;
  };
  quality: { approvalRate: number | null; pipelineFailureRate: number | null };
  stages: StageHealth[];
  revenue: {
    views: number;
    clicks: number;
    orders: number;
    gmv: number;
    commission: number;
    settled: number;
    ctr: number | null;
    conversion: number | null;
    profitUsd: number;
  };
}

export interface ThroughputDay {
  day: string;
  created: number;
  approved: number;
  rejected: number;
  published: number;
  costUsd: number;
  settledUsd: number;
}

export type Grouping = 'product' | 'template' | 'campaign' | 'brand';

export interface ProfitRow {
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
}
