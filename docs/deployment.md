# Deployment

The app is designed for Next.js deployment, including Vercel. No deployment is
performed by the build or CI workflow.

## Required setup

1. Configure a Supabase project and run `supabase/schema.sql`.
2. Configure server-only environment variables: `OPENAI_API_KEY`, `SUPABASE_URL`,
   `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `REPORTS_FROM_EMAIL`, and
   `NEXT_PUBLIC_SITE_URL`.
3. Optionally configure `METERLINE_LEADS_EMAIL`.
4. Use a verified Resend sender and the canonical production URL.
5. Run lint, tests, and a production build before deploying.
6. Configure the ingress to provide trusted client IP headers and confirm the
   production rate-limit behavior.
7. Smoke-test extraction, report creation, email, public privacy, and the OG image
   using test accounts and non-sensitive data.

Do not enable real email or create public reports during a demo without explicit
approval. Production credentials and live Supabase/Resend behavior have not been
verified as part of this repository work.
