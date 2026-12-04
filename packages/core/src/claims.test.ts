import { describe, expect, it } from 'vitest';
import { scanBannedClaims, unbackedNumbers, unsupportedClaims } from './claims.ts';

describe('scanBannedClaims', () => {
  it('flags medical, guarantee and clinical claims', () => {
    const ids = scanBannedClaims('This serum cures acne, guaranteed! Clinically proven.').map((f) => f.id);
    expect(ids).toEqual(expect.arrayContaining(['medical', 'guarantee', 'regulatory']));
  });

  it('passes ordinary product copy', () => {
    expect(scanBannedClaims('Breathable linen, relaxed fit, two pockets. Link in bio.')).toEqual([]);
  });

  it('does not match words that merely contain a banned stem', () => {
    expect(scanBannedClaims('A treasure of a bag with a curated palette')).toEqual([]);
  });
});

describe('unsupportedClaims', () => {
  it('returns claims missing from the approved list', () => {
    expect(unsupportedClaims(['breathable', 'waterproof'], ['breathable', 'machine-washable'])).toEqual([
      'waterproof',
    ]);
  });
});

describe('unbackedNumbers', () => {
  const facts = ['Price $39', 'Now 30% off', 'Battery lasts 24 hours'];

  it('accepts numbers that appear in facts', () => {
    expect(unbackedNumbers('Only $39 today, 30% off', facts)).toEqual([]);
  });

  it('flags invented discounts and prices', () => {
    expect(unbackedNumbers('Get 70% off, just $ 19', facts)).toEqual(['70%', '$19']);
  });
});
