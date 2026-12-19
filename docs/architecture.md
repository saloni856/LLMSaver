# Architecture

LLMSaver is a Next.js App Router application. The browser owns workload entry,
review, calculation, and report-link interactions. Cost calculations and public
report rendering are deterministic server/shared-library operations.

## Main paths

- `src/app/page.tsx`: overview landing page.
- `src/app/calculator/page.tsx`: workload intake, extraction review, and manual
  editing.
- `src/app/results/page.tsx`: estimate metrics, recommendations, savings breakdown,
  and report save/share.
- `src/app/flow-page.tsx`: shared client flow and browser-local workload persistence.
- `src/lib/pricing.ts`, `calculate.ts`, and `schemas.ts`: catalog, cost engine, and
  Zod validation shared by client and server.
- `src/app/api/extract/route.ts`: validates and rate-limits extraction, reserves
  daily AI budget, calls OpenAI, and validates model output.
- `src/app/api/reports/route.ts`: validates requests, writes private/public report
  fields to Supabase, sends the report email through Resend.
- `src/lib/reports.ts` and `src/app/reports/[id]/`: retrieve only public workload
  data and render the public report and its Open Graph image.
- `supabase/schema.sql`: report storage, RLS policy, atomic rate-limit and budget
  procedures.

## External services

Supabase is the persistence and shared rate-limit/budget store. OpenAI is used only
for optional extraction. Resend sends report email and optional consultation
notifications. The calculator does not call model providers or perform live price
lookups.
