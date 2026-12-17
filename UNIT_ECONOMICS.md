# Unit Economics

## User inputs

- Requests per day are converted to a 30-day month.
- Input and output tokens are priced per million tokens.
- Cache reads, cache writes, and storage use model-specific assumptions.

## Savings stages

- Downgrade: lower-cost eligible model versus the current model.
- Cache: optimized cache-read usage versus the baseline read/write mix.
- Batch: declared waitable share receives an assumed 50% discount.
- Routing: assumed 20% of traffic can move to a 50%-cheaper fitting model.
- Committed capacity: separate assumed 20% discount; an assignment assumption,
  not a published Meterline offer.

## Display reconciliation

The engine retains unrounded values. UI amounts are rounded to cents for display.
Monthly savings equal displayed current spend minus displayed optimized spend.
Annual savings equal displayed monthly savings multiplied by 12. Breakdown values
are reconciled to the displayed monthly savings.

## Limits

This is a planning estimate. It excludes taxes, egress, networking, rate limits,
guaranteed throughput, availability, and provider-specific contractual discounts
unless those values are explicitly added.
