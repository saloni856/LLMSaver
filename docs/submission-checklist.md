# Submission checklist

## Implemented in the repository

- [x] Multiple named workloads and standardized task categories.
- [x] Provider/model/task/quality selectors and cache/batch inputs.
- [x] AI extraction with schema validation, review/edit, and manual fallback.
- [x] Current, optimized, and annual headline metrics and savings breakdown.
- [x] Public report URL, private contact fields, email workflow, and OG route.
- [x] Per-IP rate limiting, body/description bounds, and daily AI budget cap.
- [x] CI workflow for lint, tests, and production build.
- [x] Documentation set (13 files under `docs/`).

## Requires environment or external verification

- [ ] Run Supabase schema in the target project and verify RPCs/RLS.
- [ ] Verify live OpenAI extraction, Resend delivery, and consultation routing.
- [ ] Verify production public-report privacy and OG image behavior.
- [ ] Configure and deploy to Vercel.
- [ ] Record the demo video and capture screenshots with test data.
- [ ] Recheck official provider prices immediately before submission.

Do not mark an external-service or deployment item complete without evidence from
the target environment.
