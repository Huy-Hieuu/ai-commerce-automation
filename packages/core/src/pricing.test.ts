import { describe, expect, it } from 'vitest';
import { discountText, formatPrice, priceFacts } from './pricing.ts';

describe('pricing', () => {
  it('formats whole and fractional prices', () => {
    expect(formatPrice(3900)).toBe('$39');
    expect(formatPrice(2499)).toBe('$24.99');
  });

  it('derives a discount only from a higher reference price', () => {
    expect(discountText(3900, 5500)).toBe('29% off');
    expect(discountText(3900, 3900)).toBeUndefined();
    expect(discountText(3900, null)).toBeUndefined();
  });

  it('lists facts that back the numbers a script shows', () => {
    expect(priceFacts({ priceCents: 3900, compareAtCents: 5500 })).toEqual([
      'Price $39',
      'Was $55',
      'Save 29% off',
    ]);
  });
});
