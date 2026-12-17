# Security and privacy

## Secrets and service roles

Keep `OPENAI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `RESEND_API_KEY` on the
server. Do not prefix them with `NEXT_PUBLIC_`. The Supabase service-role key
bypasses row-level security and must never reach client bundles, logs, or public
reports.

## Abuse and input limits

- Extraction requests: 10 per client IP per minute.
- Report requests: 5 per client IP per minute.
- Request bodies are limited to 24 KB; extraction descriptions to 4,000 characters;
  workloads to eight.
- AI calls reserve against an atomic $5-per-UTC-day budget.
- Rate-limit and budget state are stored in Supabase; endpoints fail closed if
  protection storage is unavailable.
- IP addresses are HMAC-hashed with the service-role key before rate-limit storage.

The app reads `x-real-ip` first and the first `x-forwarded-for` value second.
Configure the production proxy to overwrite or securely set these headers; do not
trust client-supplied forwarding headers at an untrusted ingress.

## Report privacy

Email, company, role, and lead intent are stored in private database columns.
Public report reads select only `public_data`; the public payload contains validated
workloads, not contact fields. The Open Graph image is generic and includes only a
short report ID prefix. Anyone with a report URL can access its workload estimates;
the URL is an unguessable UUID, not authentication.
