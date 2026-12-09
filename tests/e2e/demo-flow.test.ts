import { describe, expect, it } from 'vitest';

/**
 * End-to-end demo flow against a running stack (`docker compose up`):
 * products -> review-ready videos -> review -> publish (file export + sandbox) -> analytics.
 * Defaults to the demo batch (5 products x 4 variants = 20 videos); CI runs a smaller one via E2E_PRODUCTS / E2E_VARIANTS.
 */
const API = process.env.API_URL ?? 'http://localhost:3000/api';
const HEADERS = {
  'content-type': 'application/json',
  ...(process.env.API_KEY ? { 'x-api-key': process.env.API_KEY } : {}),
};
const PIPELINE = ['script', 'source', 'compliance', 'render', 'caption', 'qc'];
const PRODUCTS = Number(process.env.E2E_PRODUCTS ?? 5);
const VARIANTS = Number(process.env.E2E_VARIANTS ?? 4);
const TOTAL = PRODUCTS * VARIANTS;
// Browser rendering is serial per local user; larger demo batches need a larger wait budget.
const BATCH_TIMEOUT_MS = Math.max(30, TOTAL * 3) * 60_000;

async function call<T = any>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API}${path}`, { ...init, headers: { ...HEADERS, ...init.headers } });
  const body = await response.text();
  if (!response.ok) throw new Error(`${init.method ?? 'GET'} ${path} -> ${response.status}: ${body}`);
  return (body ? JSON.parse(body) : undefined) as T;
}

const post = <T = any>(path: string, body: unknown) =>
  call<T>(path, { method: 'POST', body: JSON.stringify(body) });

async function waitFor<T>(what: string, probe: () => Promise<T | null>, timeoutMs: number): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const value = await probe();
    if (value !== null) return value;
    await new Promise((resolve) => setTimeout(resolve, 2_000));
  }
  throw new Error(`Timed out waiting for ${what}`);
}

describe('demo flow', () => {
  it(`turns ${PRODUCTS} products into ${TOTAL} reviewed, published videos`, async () => {
    expect((await call('/health')).status).toBe('ok');

    const products = await call<any[]>('/products');
    const channels = await call<any[]>('/channels');
    const tiktok = channels.find((c) => c.kind === 'tiktok_shop');
    const fileExport = channels.find((c) => c.kind === 'file_export');
    const picked = products.filter((p) => p.brand.slug === 'lune-atelier').slice(0, PRODUCTS);
    expect(picked).toHaveLength(PRODUCTS);

    const created = await post('/batches', {
      name: `E2E: ${PRODUCTS} products x ${VARIANTS} variants`,
      productIds: picked.map((p) => p.id),
      variantsPerProduct: VARIANTS,
      channelId: tiktok.id,
      requestedBy: 'e2e',
    });
    expect(created.itemCount).toBe(TOTAL);
    const batchId = created.batch.id;

    const progress = await waitFor(
      'the batch to leave the pipeline',
      async () => {
        const batch = await call(`/batches/${batchId}`);
        const inFlight = PIPELINE.reduce((sum, stage) => sum + (batch.progress[stage] ?? 0), 0);
        const total = Object.values<number>(batch.progress).reduce((sum, n) => sum + n, 0);
        return total === TOTAL && inFlight === 0 ? batch.progress : null;
      },
      BATCH_TIMEOUT_MS,
    );
    expect(progress).toEqual({ review: TOTAL });

    const items = await call<any[]>(`/items?batchId=${batchId}&state=review`);
    expect(items).toHaveLength(TOTAL);
    expect(new Set(items.map((i) => i.templateId)).size).toBe(Math.min(3, VARIANTS));

    const detail = await call(`/items/${items[0].id}`);
    expect(detail.qc.passed).toBe(true);
    expect(detail.outputs.renderer).toBe(process.env.VIDEO_RENDERER ?? 'hyperframes');
    const renderAudit = detail.timeline.find(
      (e: any) => e.actor === 'worker:render' && e.action === 'stage_succeeded',
    );
    expect(renderAudit).toBeDefined();
    expect(renderAudit.data.renderer).toBe(detail.outputs.renderer);
    expect(renderAudit.data.wallSeconds).toBeGreaterThan(0);
    expect(detail.durationSec).toBeGreaterThanOrEqual(15);
    expect(detail.durationSec).toBeLessThanOrEqual(30);
    expect(detail.compliance.passed).toBe(true);
    expect(detail.timeline.filter((e: any) => e.action === 'stage_succeeded')).toHaveLength(6);
    expect(new Set(detail.costs.map((c: any) => c.kind))).toEqual(
      new Set(['llm', 'vision', 'tts', 'render', 'storage']),
    );

    const video = await fetch(`${API}/files/${detail.outputs.videoKey}`, {
      headers: { range: 'bytes=0-1023' },
    });
    expect(video.status).toBe(206);
    expect(video.headers.get('content-type')).toBe('video/mp4');

    const [rejected, ...rest] = items;
    await post(`/items/${rejected.id}/reject`, { reviewer: 'e2e', seconds: 20, reason: 'Hook too generic' });
    const approval = await post('/items/bulk', {
      action: 'approve',
      ids: rest.map((i) => i.id),
      reviewer: 'e2e',
      secondsEach: 30,
    });
    expect(approval.ok).toBe(TOTAL - 1);

    const [toTiktok, ...toExport] = rest;
    await post(`/items/${toTiktok.id}/schedule`, {});
    const scheduled = await post('/items/bulk', {
      action: 'schedule',
      ids: toExport.map((i) => i.id),
      channelId: fileExport.id,
    });
    expect(scheduled.ok).toBe(TOTAL - 2);

    await waitFor(
      'all approved items to publish',
      async () => {
        const batch = await call(`/batches/${batchId}`);
        return batch.progress.published === TOTAL - 1 ? batch : null;
      },
      3 * 60_000,
    );

    const exported = await call(`/items/${toExport[0].id}`);
    const manifest = await call(`/files/${exported.publications[0].externalId}/manifest.json`);
    expect(manifest.files).toHaveLength(3);
    expect(manifest.caption).toContain('#ad');

    const sandbox = await call(`/items/${toTiktok.id}`);
    expect(sandbox.publications[0].externalId).toMatch(/^sbx_tiktok_shop_/);

    const summary = await call('/analytics/summary');
    expect(summary.cost.perApprovedUsd).toBeGreaterThan(0);
    expect(summary.items.byState.published).toBeGreaterThanOrEqual(TOTAL - 1);
  });

  it('starts a batch for a brand-new product in one call, as the n8n workflow does', async () => {
    const channels = await call<any[]>('/channels');
    const sku = `E2E-NEW-${Date.now()}`;
    // No photos yet: every variant needs the generated background, and they source in parallel.
    const created = await post('/batches/from-product', {
      product: {
        brandSlug: 'lune-atelier',
        sku,
        title: 'Washed Silk Scarf',
        category: 'fashion',
        priceCents: 3400,
        features: ['70 x 70 cm square', 'Hand-rolled edges'],
        claims: [{ id: 'silk', text: '100% mulberry silk' }],
      },
      channelId: channels.find((c) => c.kind === 'tiktok_shop').id,
      variants: 2,
      requestedBy: 'e2e',
    });
    expect(created.product.sku).toBe(sku);
    expect(created.itemCount).toBe(2);

    const progress = await waitFor(
      'the new product batch to leave the pipeline',
      async () => {
        const batch = await call(`/batches/${created.batch.id}`);
        const inFlight = PIPELINE.reduce((sum, stage) => sum + (batch.progress[stage] ?? 0), 0);
        return inFlight === 0 ? batch.progress : null;
      },
      10 * 60_000,
    );
    expect(progress).toEqual({ review: 2 });
  });
});
