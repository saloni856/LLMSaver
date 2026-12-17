# Testing and CI

The GitHub Actions workflow uses Node 20 and runs `npm ci`, ESLint, Vitest, and a
production build.

The test suite covers:

- Calculator repeatability, cost scaling, cache prices, cache storage, savings
  reconciliation, recommendations, task categories, and catalog coverage.
- Extraction API response validation, server-side key use, and manual-entry
  fallback.
- Report persistence/email behavior and public-data privacy.
- Public report validation and storage failures.

Run locally:

```bash
npm ci
npm run lint
npm test
npm run build
```

External integrations are mocked in tests; passing them does not establish that
live Supabase, OpenAI, Resend, or deployment credentials work. Verify those in a
non-production environment before release.
