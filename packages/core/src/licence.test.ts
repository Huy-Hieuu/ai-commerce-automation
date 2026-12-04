import { describe, expect, it } from 'vitest';
import { type Licence, licenceProblems } from './licence.ts';

const base: Licence = {
  type: 'creator_authorised',
  holder: 'Creator A',
  reference: 'contract-17',
  channels: ['tiktok_shop'],
  commercialUse: true,
};
const now = new Date('2026-06-01T00:00:00Z');

describe('licenceProblems', () => {
  it('accepts a valid licence for a covered channel', () => {
    expect(licenceProblems(base, 'tiktok_shop', now)).toEqual([]);
  });

  it('rejects expired, uncovered and non-commercial licences', () => {
    const codes = licenceProblems(
      { ...base, expiresAt: '2026-01-01', commercialUse: false, reference: ' ' },
      'instagram_reels',
      now,
    ).map((p) => p.code);
    expect(codes.sort()).toEqual([
      'channel_not_covered',
      'expired',
      'missing_reference',
      'no_commercial_use',
    ]);
  });

  it('treats * as every channel', () => {
    expect(licenceProblems({ ...base, channels: ['*'] }, 'instagram_reels', now)).toEqual([]);
  });
});
