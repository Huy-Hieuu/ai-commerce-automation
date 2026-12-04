import { describe, expect, it } from 'vitest';
import { SandboxSocialAdapter } from './sandbox.ts';
import { RETURN_RATE, SETTLEMENT_DAYS, syntheticMetrics } from './synthetic-metrics.ts';
import { PublishRejectedError, type PublishRequest } from './types.ts';

const request: PublishRequest = {
  publicationId: 'pub-1',
  channel: { id: 'c', kind: 'tiktok_shop', name: 'TikTok Shop' },
  item: {
    id: 'i',
    caption: 'Linen shirt #ad',
    hashtags: ['#linen'],
    durationSec: 15,
    videoKey: 'v',
    thumbnailKey: 't',
    captionsKey: 'c',
  },
  product: { sku: 'S1', title: 'Shirt', affiliateUrl: 'https://example.com/p/1' },
};

describe('SandboxSocialAdapter', () => {
  const adapter = new SandboxSocialAdapter('tiktok_shop', 2_000);

  it('accepts a compliant post and returns a stable sandbox id', async () => {
    const first = await adapter.publish(request);
    expect(first.externalId).toMatch(/^sbx_tiktok_shop_/);
    expect((await adapter.publish(request)).externalId).toBe(first.externalId);
  });

  it('rejects posts that break channel rules', async () => {
    await expect(
      adapter.publish({ ...request, item: { ...request.item, caption: 'no disclosure', durationSec: 75 } }),
    ).rejects.toBeInstanceOf(PublishRejectedError);
    await expect(
      adapter.publish({ ...request, product: { ...request.product, affiliateUrl: null } }),
    ).rejects.toThrow(/affiliate link/);
  });
});

describe('syntheticMetrics', () => {
  const publishedAt = new Date('2026-11-01T09:00:00Z');
  const base = { publicationId: 'pub-1', publishedAt, priceCents: 3_900, commissionRate: 0.12 };
  const day = (offset: number) => new Date(Date.UTC(2026, 10, 1 + offset)).toISOString().slice(0, 10);

  it('is deterministic and decays after day one', () => {
    const d0 = syntheticMetrics({ ...base, day: day(0) }, 2_000);
    expect(syntheticMetrics({ ...base, day: day(0) }, 2_000)).toEqual(d0);
    expect(syntheticMetrics({ ...base, day: day(10) }, 2_000).views).toBeLessThan(d0.views);
  });

  it('settles commission only after the return window, net of returns', () => {
    const early = syntheticMetrics({ ...base, day: day(SETTLEMENT_DAYS - 1) }, 50_000);
    expect(early.settledCommissionCents).toBe(0);
    const source = syntheticMetrics({ ...base, day: day(0) }, 50_000);
    const settled = syntheticMetrics({ ...base, day: day(SETTLEMENT_DAYS) }, 50_000);
    expect(settled.settledCommissionCents).toBe(Math.round(source.commissionCents * (1 - RETURN_RATE)));
  });

  it('reports nothing before publishing', () => {
    expect(syntheticMetrics({ ...base, day: '2026-10-30' }, 2_000).views).toBe(0);
  });
});
