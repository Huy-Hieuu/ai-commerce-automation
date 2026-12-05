/** Display strings for prices. Scripts may only show numbers that appear in `priceFacts`. */
export function formatPrice(cents: number, currency = 'USD'): string {
  const value = cents / 100;
  const digits = Number.isInteger(value) ? 0 : 2;
  if (currency === 'USD') return `$${value.toFixed(digits)}`;
  return `${value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })} ${currency}`;
}

/** "30% off" when there is a real reference price, otherwise undefined. */
export function discountText(
  priceCents: number,
  compareAtCents: number | null | undefined,
): string | undefined {
  if (!compareAtCents || compareAtCents <= priceCents) return undefined;
  return `${Math.round((1 - priceCents / compareAtCents) * 100)}% off`;
}

export function priceFacts(product: {
  priceCents: number;
  compareAtCents?: number | null;
  currency?: string;
}): string[] {
  const facts = [`Price ${formatPrice(product.priceCents, product.currency)}`];
  if (product.compareAtCents) facts.push(`Was ${formatPrice(product.compareAtCents, product.currency)}`);
  const discount = discountText(product.priceCents, product.compareAtCents);
  if (discount) facts.push(`Save ${discount}`);
  return facts;
}
