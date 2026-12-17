# Tests

## Automated suite

The Vitest suite contains 28 tests across 4 files:

- `src/lib/calculate.test.ts`: cost formulas, cache and batch effects, routing,
  reconciliation, quality tiers, and catalog coverage.
- `src/lib/reports.test.ts`: report transformation and privacy behavior.
- `src/app/api/extract/route.test.ts`: extraction validation and fallback behavior.
- `src/app/api/reports/route.test.ts`: report API validation and public behavior.

## Commands

```bash
npm ci
npm run lint
npx tsc --noEmit
npm test
npm run build
```

## External integration evidence

Unit tests mock external dependencies. They do not prove live OpenAI, Supabase,
Resend, public URL, or Vercel behavior. Live checks require real credentials and
must verify AI extraction, budget reservation, report saving, email delivery,
public privacy, and share-link creation.

## User journeys to verify

1. Enter a workload manually.
2. Extract and edit an AI-proposed workload.
3. Confirm workloads and calculate estimates.
4. Save a report with email and optional company/role.
5. Copy the public link.
6. Open the link privately and confirm contact details are absent.
