# Prompts

## Workload extraction

The server sends a natural-language workload description to GPT-4.1 mini and requests
only strict JSON matching `workloadListSchema`.

The schema covers workload name, provider, model, task type, quality requirement,
requests per day, input/output tokens, cache hit rate, repeated input prefix,
batchable percentage, and inferred fields.

## Validation and fallback

- Description length is capped at 4,000 characters.
- Extraction is limited to eight workloads.
- Zod validates every response before it reaches the client.
- Invalid or failed responses show an explicit error and preserve manual entry.
- Extracted values are labeled and must be reviewed before calculation.

## Cost protection

The server reserves a conservative maximum extraction cost in Supabase before the
provider call. The configured reserve target is $5 per UTC day across server
instances. Provider credentials are never sent to the browser.
