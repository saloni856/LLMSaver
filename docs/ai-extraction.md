# AI workload extraction

The optional extraction endpoint accepts a natural-language description up to
4,000 characters and extracts one to eight workloads. OpenAI GPT-4.1 mini returns
JSON; the server parses it and validates each workload with Zod before returning it
to the browser.

The user must review, edit, and confirm extracted workloads before calculation.
Inferred or defaulted fields are identified for review. If the key is missing,
protection service is unavailable, the upstream call fails, the response is invalid,
or schema validation fails, the endpoint returns an error and manual entry remains
available.

Extraction defaults are 10,000 requests/day, 1,200 input tokens, 500 output tokens,
zero for cache/batch percentages, OpenAI GPT-4.1 mini, Chat, and “Good enough is
fine.” Defaults and interpretations are included in `inferredFields`.

The server reserves up to $0.0103 per call before sending a request. This covers
20,000 input and 1,400 output tokens at the catalog's GPT-4.1 mini rates. Atomic
reservations enforce the configured $5-per-UTC-day limit across app instances.
