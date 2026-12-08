import type { CostKind, FailureStage, ItemState, Licence, Report, Script } from '@aca/core';
import {
  boolean,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

const id = () => uuid('id').primaryKey().defaultRandom();
const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();

export const brands = pgTable('brands', {
  id: id(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  voice: text('voice').notNull(),
  accentColor: text('accent_color').notNull(),
  createdAt: createdAt(),
});

export const channels = pgTable('channels', {
  id: id(),
  kind: text('kind').$type<'file_export' | 'tiktok_shop' | 'instagram_reels'>().notNull(),
  name: text('name').notNull(),
  sandbox: boolean('sandbox').notNull().default(true),
  createdAt: createdAt(),
});

export interface ProductClaim {
  id: string;
  text: string;
}

export const products = pgTable(
  'products',
  {
    id: id(),
    brandId: uuid('brand_id')
      .notNull()
      .references(() => brands.id),
    sku: text('sku').notNull().unique(),
    title: text('title').notNull(),
    category: text('category').notNull(),
    priceCents: integer('price_cents').notNull(),
    compareAtCents: integer('compare_at_cents'),
    currency: text('currency').notNull().default('USD'),
    description: text('description').notNull(),
    features: jsonb('features').$type<string[]>().notNull().default([]),
    claims: jsonb('claims').$type<ProductClaim[]>().notNull().default([]),
    facts: jsonb('facts').$type<string[]>().notNull().default([]),
    affiliateUrl: text('affiliate_url'),
    commissionRate: real('commission_rate').notNull().default(0.1),
    source: text('source').$type<'seed' | 'csv' | 'json' | 'url' | 'api'>().notNull(),
    sourceRef: text('source_ref'),
    createdAt: createdAt(),
  },
  (t) => [index('products_brand_idx').on(t.brandId)],
);

export const mediaAssets = pgTable(
  'media_assets',
  {
    id: id(),
    kind: text('kind').$type<'image' | 'video' | 'audio'>().notNull(),
    role: text('role').$type<'product' | 'lifestyle' | 'music' | 'broll'>().notNull(),
    title: text('title').notNull(),
    brandId: uuid('brand_id').references(() => brands.id),
    productId: uuid('product_id').references(() => products.id),
    storageKey: text('storage_key').notNull().unique(),
    mime: text('mime').notNull(),
    width: integer('width'),
    height: integer('height'),
    durationSec: real('duration_sec'),
    bytes: integer('bytes').notNull(),
    tags: jsonb('tags').$type<string[]>().notNull().default([]),
    licence: jsonb('licence').$type<Licence>().notNull(),
    createdAt: createdAt(),
  },
  (t) => [index('media_product_idx').on(t.productId), index('media_role_idx').on(t.role)],
);

export const campaigns = pgTable('campaigns', {
  id: id(),
  brandId: uuid('brand_id')
    .notNull()
    .references(() => brands.id),
  name: text('name').notNull(),
  objective: text('objective').notNull(),
  createdAt: createdAt(),
});

export const batches = pgTable('batches', {
  id: id(),
  campaignId: uuid('campaign_id').references(() => campaigns.id),
  channelId: uuid('channel_id')
    .notNull()
    .references(() => channels.id),
  name: text('name').notNull(),
  productIds: jsonb('product_ids').$type<string[]>().notNull(),
  templateIds: jsonb('template_ids').$type<string[]>().notNull(),
  variantsPerProduct: integer('variants_per_product').notNull(),
  requestedBy: text('requested_by').notNull(),
  createdAt: createdAt(),
});

export interface ItemOutputs {
  /** Library media id per script line (hook, beats, call to action). */
  shots?: string[];
  musicId?: string;
  draftKey?: string;
  renderer?: 'hyperframes' | 'svg';
  videoKey?: string;
  captionsKey?: string;
  thumbnailKey?: string;
  segments?: { kind: 'hook' | 'beat' | 'cta'; text: string; startSec: number; endSec: number }[];
  cues?: { startSec: number; endSec: number; text: string }[];
  bytes?: number;
}

export interface ItemFailure {
  stage: FailureStage;
  message: string;
  permanent: boolean;
  at: string;
}

export const contentItems = pgTable(
  'content_items',
  {
    id: id(),
    batchId: uuid('batch_id')
      .notNull()
      .references(() => batches.id),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id),
    channelId: uuid('channel_id')
      .notNull()
      .references(() => channels.id),
    templateId: text('template_id').notNull(),
    variant: integer('variant').notNull(),
    state: text('state').$type<ItemState>().notNull(),
    /** Pipeline generation. Bumped on retry and edit; jobs for an older run are ignored. */
    run: integer('run').notNull().default(1),
    script: jsonb('script').$type<Script>(),
    scriptEdited: boolean('script_edited').notNull().default(false),
    mediaIds: jsonb('media_ids').$type<string[]>().notNull().default([]),
    compliance: jsonb('compliance').$type<Report>(),
    qc: jsonb('qc').$type<Report>(),
    risk: real('risk'),
    reviewRoute: text('review_route').$type<'human' | 'auto_approve'>(),
    outputs: jsonb('outputs').$type<ItemOutputs>().notNull().default({}),
    durationSec: real('duration_sec'),
    failure: jsonb('failure').$type<ItemFailure>(),
    createdAt: createdAt(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('items_state_idx').on(t.state, t.updatedAt),
    index('items_batch_idx').on(t.batchId),
    index('items_product_idx').on(t.productId),
  ],
);

export const stageRuns = pgTable(
  'stage_runs',
  {
    id: id(),
    itemId: uuid('item_id')
      .notNull()
      .references(() => contentItems.id),
    stage: text('stage').notNull(),
    run: integer('run').notNull(),
    attempt: integer('attempt').notNull(),
    status: text('status').$type<'succeeded' | 'failed' | 'skipped'>().notNull(),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
    finishedAt: timestamp('finished_at', { withTimezone: true }).notNull().defaultNow(),
    durationMs: integer('duration_ms').notNull(),
    error: text('error'),
  },
  (t) => [index('stage_runs_item_idx').on(t.itemId), index('stage_runs_stage_idx').on(t.stage, t.finishedAt)],
);

export const costEntries = pgTable(
  'cost_entries',
  {
    id: id(),
    itemId: uuid('item_id')
      .notNull()
      .references(() => contentItems.id),
    stage: text('stage').notNull(),
    kind: text('kind').$type<CostKind>().notNull(),
    quantity: doublePrecision('quantity').notNull(),
    unit: text('unit').notNull(),
    amountUsd: doublePrecision('amount_usd').notNull(),
    estimated: boolean('estimated').notNull(),
    createdAt: createdAt(),
  },
  (t) => [index('cost_item_idx').on(t.itemId), index('cost_created_idx').on(t.createdAt)],
);

export const reviews = pgTable(
  'reviews',
  {
    id: id(),
    itemId: uuid('item_id')
      .notNull()
      .references(() => contentItems.id),
    decision: text('decision').$type<'approve' | 'reject' | 'edit' | 'auto_approve'>().notNull(),
    reviewer: text('reviewer').notNull(),
    reason: text('reason'),
    seconds: integer('seconds').notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [index('reviews_item_idx').on(t.itemId)],
);

export const publications = pgTable(
  'publications',
  {
    id: id(),
    itemId: uuid('item_id')
      .notNull()
      .references(() => contentItems.id),
    channelId: uuid('channel_id')
      .notNull()
      .references(() => channels.id),
    status: text('status').$type<'scheduled' | 'published' | 'failed'>().notNull(),
    scheduledAt: timestamp('scheduled_at', { withTimezone: true }).notNull(),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    externalId: text('external_id'),
    externalUrl: text('external_url'),
    error: text('error'),
    createdAt: createdAt(),
  },
  (t) => [index('publications_item_idx').on(t.itemId), index('publications_status_idx').on(t.status)],
);

export const metricSnapshots = pgTable(
  'metric_snapshots',
  {
    id: id(),
    publicationId: uuid('publication_id')
      .notNull()
      .references(() => publications.id),
    day: date('day', { mode: 'string' }).notNull(),
    views: integer('views').notNull(),
    clicks: integer('clicks').notNull(),
    orders: integer('orders').notNull(),
    gmvCents: integer('gmv_cents').notNull(),
    commissionCents: integer('commission_cents').notNull(),
    settledCommissionCents: integer('settled_commission_cents').notNull(),
    synthetic: boolean('synthetic').notNull(),
  },
  (t) => [uniqueIndex('metrics_publication_day_idx').on(t.publicationId, t.day)],
);

export const auditEvents = pgTable(
  'audit_events',
  {
    id: id(),
    entity: text('entity').notNull(),
    entityId: uuid('entity_id').notNull(),
    action: text('action').notNull(),
    fromState: text('from_state'),
    toState: text('to_state'),
    actor: text('actor').notNull(),
    data: jsonb('data').$type<Record<string, unknown>>(),
    createdAt: createdAt(),
  },
  (t) => [index('audit_entity_idx').on(t.entity, t.entityId), index('audit_created_idx').on(t.createdAt)],
);

export const deadLetters = pgTable(
  'dead_letters',
  {
    id: id(),
    queue: text('queue').notNull(),
    itemId: uuid('item_id').references(() => contentItems.id),
    publicationId: uuid('publication_id').references(() => publications.id),
    jobId: text('job_id').notNull(),
    error: text('error').notNull(),
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull(),
    attempts: integer('attempts').notNull(),
    createdAt: createdAt(),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  },
  (t) => [index('dead_letters_open_idx').on(t.resolvedAt, t.queue)],
);

export type Product = typeof products.$inferSelect;
export type MediaAsset = typeof mediaAssets.$inferSelect;
export type ContentItem = typeof contentItems.$inferSelect;
export type Channel = typeof channels.$inferSelect;
export type Brand = typeof brands.$inferSelect;
export type Batch = typeof batches.$inferSelect;
export type Publication = typeof publications.$inferSelect;
