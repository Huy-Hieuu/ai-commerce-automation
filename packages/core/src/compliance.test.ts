import { describe, expect, it } from 'vitest';
import { CHANNEL_RULES } from './channel-rules.ts';
import { type ComplianceInput, evaluateCompliance } from './compliance.ts';

const input: ComplianceInput = {
  script: {
    angle: 'Problem / solution',
    hook: 'Hot commute? Try this shirt',
    beats: [
      { text: 'Breathable European linen', visual: 'product' },
      { text: 'Relaxed fit, two chest pockets', visual: 'detail' },
      { text: 'Now 30% off at $39', visual: 'lifestyle' },
    ],
    cta: 'Tap the product link',
    caption: 'Linen shirt for hot days #ad',
    hashtags: ['#linen', '#ootd'],
    claimsUsed: ['breathable'],
  },
  product: { approvedClaimIds: ['breathable', 'machine-washable'], facts: ['$39', '30% off'] },
  media: [
    {
      id: 'img-1',
      licence: {
        type: 'brand_supplied',
        holder: 'Brand',
        reference: 'brand-pack-1',
        channels: ['*'],
        commercialUse: true,
      },
    },
  ],
  channelKind: 'tiktok_shop',
  channel: CHANNEL_RULES.tiktok_shop,
  now: new Date('2026-06-01'),
};

const failing = (report: ReturnType<typeof evaluateCompliance>) =>
  report.checks.filter((c) => c.status === 'fail').map((c) => c.id);

describe('evaluateCompliance', () => {
  it('passes a clean script with licensed media', () => {
    const report = evaluateCompliance(input);
    expect(failing(report)).toEqual([]);
    expect(report.passed).toBe(true);
  });

  it('blocks unsupported claims, invented numbers and missing disclosure', () => {
    const report = evaluateCompliance({
      ...input,
      script: {
        ...input.script,
        beats: [...input.script.beats, { text: 'Cures back pain, 70% off', visual: 'cta' }],
        caption: 'Linen shirt',
        claimsUsed: ['breathable', 'wrinkle-free'],
      },
    });
    expect(report.passed).toBe(false);
    expect(failing(report).sort()).toEqual(['banned_claims', 'claim_support', 'disclosure', 'numbers']);
  });

  it('blocks expired media licences', () => {
    const report = evaluateCompliance({
      ...input,
      media: [{ id: 'clip-9', licence: { ...input.media[0]!.licence, expiresAt: '2026-01-01' } }],
    });
    expect(failing(report)).toEqual(['media_licences']);
  });
});
