import { DEFAULT_PRICE_BOOK, type PriceBook, priceUsage, type Usage } from '@aca/core';
import type { Executor } from './client.ts';
import { costEntries } from './schema.ts';

export interface CostRecord {
  usage: Usage;
  /** True when the quantity is estimated (fake provider, model) rather than metered. */
  estimated: boolean;
}

export async function recordCosts(
  ex: Executor,
  itemId: string,
  stage: string,
  records: readonly CostRecord[],
  book: PriceBook = DEFAULT_PRICE_BOOK,
): Promise<void> {
  const rows = records
    .map(({ usage, estimated }) => ({ line: priceUsage(usage, book), estimated }))
    .filter(({ line }) => line.quantity > 0)
    .map(({ line, estimated }) => ({
      itemId,
      stage,
      kind: line.kind,
      quantity: line.quantity,
      unit: line.unit,
      amountUsd: line.amountUsd,
      estimated,
    }));
  if (rows.length) await ex.insert(costEntries).values(rows);
}
