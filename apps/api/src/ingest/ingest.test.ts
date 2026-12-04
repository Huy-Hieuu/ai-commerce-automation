import { describe, expect, it } from 'vitest';
import { parseProductCsv } from './csv.ts';
import { parseProductPage } from './url.ts';

describe('parseProductCsv', () => {
  it('parses valid rows and reports invalid ones by line', () => {
    const csv = [
      'brand,sku,title,category,price,compare_at,features,claims,affiliate_url',
      'lune-atelier,LIN-1,Linen Shirt,fashion,39.00,55.00,Two pockets|Relaxed fit,Breathable linen|Machine washable,https://example.com/p/1',
      'lune-atelier,LIN-2,Bad Row,fashion,not-a-price,,,,',
    ].join('\n');
    const { products, errors } = parseProductCsv(csv);
    expect(products).toHaveLength(1);
    expect(products[0]).toMatchObject({
      sku: 'LIN-1',
      priceCents: 3900,
      compareAtCents: 5500,
      features: ['Two pockets', 'Relaxed fit'],
      claims: [
        { id: 'breathable-linen', text: 'Breathable linen' },
        { id: 'machine-washable', text: 'Machine washable' },
      ],
    });
    expect(errors).toEqual([{ row: 3, error: expect.stringContaining('priceCents') }]);
  });
});

describe('parseProductPage', () => {
  it('reads schema.org JSON-LD products', () => {
    const html = `<html><head><script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"WebPage"},{"@type":"Product","name":"Pour-Over Set","sku":"PO-1","offers":{"price":"45.00","priceCurrency":"USD"}}]}</script></head></html>`;
    const product = parseProductPage(html, 'https://shop.example/p', {
      brandSlug: 'kova-home',
      category: 'home',
    });
    expect(product).toMatchObject({
      sku: 'PO-1',
      title: 'Pour-Over Set',
      priceCents: 4500,
      affiliateUrl: 'https://shop.example/p',
    });
  });

  it('falls back to OpenGraph tags', () => {
    const html = `<meta property="og:title" content="Tote Bag"><meta property="product:price:amount" content="29">`;
    const product = parseProductPage(html, 'https://shop.example/tote', {
      brandSlug: 'lune-atelier',
      category: 'fashion',
    });
    expect(product.title).toBe('Tote Bag');
    expect(product.priceCents).toBe(2900);
    expect(product.sku).toMatch(/^url-/);
  });
});
