# Caching and savings

Cache fields measure different things:

- **Repeated input prefix** is the percentage of each request's input that could
  be reused.
- **Cache hit rate** is the percentage of requests that actually read the cached
  prefix.

For monthly input tokens `T`, repeated-prefix percentage `P`, and hit rate `H`:

- Eligible prefix tokens: `T * P / 100`.
- Cache read tokens: eligible prefix tokens `* H / 100`.
- Cache write tokens: eligible prefix tokens minus cache read tokens.
- Non-repeated input tokens remain at the model's standard input rate.

The model catalog applies published cache-read and cache-write prices where
available. Cache storage is added for catalog entries with an explicit storage
rate. Cache writes that have no separate surcharge use the standard input price.
When a provider publishes no cached-input discount, a hit does not create cache
savings.

The current estimate uses the user's hit rate. The optimized scenario assumes all
eligible prefixes are hits, so it represents potential savings rather than a
forecast. One-hour cache retention is used for the legacy Gemini 2.0 Flash storage
estimate.

The savings breakdown is a sequence of incremental stages: model downgrade,
caching, batch, routing, and committed capacity. Each stage is bounded by the
previous stage's best estimate; unprofitable individual stages contribute zero.
This keeps the component totals reconcilable with total monthly savings.
