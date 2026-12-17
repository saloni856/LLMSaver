# Architecture

## Overview

LLMSaver is a Next.js App Router application using React, TypeScript, Tailwind CSS,
Zod, Supabase, OpenAI, and Resend. Client components own workload entry and
calculation state; server routes handle credentialed AI extraction and report APIs.

## Main layers

- `src/app/page.tsx`: intake, workload review, dashboard, and sharing UI.
- `src/lib/calculate.ts`: model selection, cost estimation, and savings stages.
- `src/lib/pricing.ts`: provider/model catalog and cache assumptions.
- `src/lib/schemas.ts`: Zod request and workload validation.
- `src/app/api/extract/route.ts`: OpenAI extraction with server-only keys.
- `src/app/api/reports/route.ts`: report creation and private lead capture.
- `src/app/api/reports/[id]/route.ts`: public report read boundary.
- `src/app/reports/[id]/`: public report and dynamic Open Graph image.
- `supabase/schema.sql`: public/private storage, rate limits, and AI budget.

## Data flow

1. Workloads are entered manually or extracted by the server route.
2. Extracted objects are displayed for editing and confirmed by the user.
3. The cost engine uses a 30-day month and independently calculates input, cached
   reads, cache writes, output, batch, routing, and capacity effects.
4. Reports are persisted by the server and assigned a unique public ID.
5. Public report routes select only workload and estimate fields.

## Security boundary

Provider credentials remain server-side. Supabase and email configuration are not
rendered as client environment variables. Public report reads must continue to
exclude private contact fields.
