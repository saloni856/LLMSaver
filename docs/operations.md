# Operations

## Environment and dependencies

Use Node.js 20 or newer. Install from the lockfile with `npm ci`; start locally
with `npm run dev`. The example environment file lists required variables.

## External dependencies

The calculator itself is local and deterministic. Extraction needs OpenAI plus
Supabase protection RPCs. Report saving needs Supabase. Email needs Resend.
Public reports need Supabase. Missing or failing services return explicit errors;
AI failure leaves manual entry available, and email failure preserves a successfully
saved report link.

## Monitoring recommendations

Monitor API 4xx/5xx rates, Supabase RPC/database errors, OpenAI reservation usage,
Resend delivery failures, and server-side request duration. Do not log request
bodies, service keys, emails, or other report contact fields. Alert before the
daily AI reservation cap is reached.

## Recovery

If Supabase is unavailable, protected APIs fail closed. Restore Supabase and verify
its RPCs and RLS before reopening those features. If Resend is unavailable after a
report is stored, users still receive the report URL in the API response; share it
through the app's copy-link action.
