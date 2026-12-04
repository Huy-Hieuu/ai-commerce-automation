# 010. Every stage writes to a cost ledger

- Status: accepted
- Date: 2026-12-04

## Context

Cost per approved asset is the main unit-economics metric.
Estimating it from invoices at month end is too late and too coarse to act on.

## Decision

Each stage records `cost_entries` (kind, quantity, unit, USD amount, estimated flag) in the same transaction as its state change.
Prices come from a `PriceBook`; metered usage comes from provider responses and measured render time.
Review time is recorded from the console and priced at the reviewer rate.

## Alternatives considered

- Provider invoices only: accurate in total, impossible to attribute to products, templates, or campaigns.

## Consequences

- Cost per approved asset, per product, and per template is a query, not a spreadsheet.
- Estimated and metered costs are distinguishable, so the model can be checked against reality.
