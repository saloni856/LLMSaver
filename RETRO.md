# Retrospective

## What worked

- Starting from an existing Next.js foundation made validation faster.
- A static, typed model catalog kept recommendations and tests deterministic.
- Zod validation and manual fallback allowed the UI to remain usable without API
  configuration.
- Display-only rounding and a reconciliation helper prevented common cent errors.

## What was difficult

- Public and private report fields had to be separated carefully.
- Cache semantics vary across providers and change over time.
- Some provider names in this exercise do not correspond to stable public model
  identifiers; every catalog rate remains labeled as an estimate and source caveats
  are preserved.
- Live credentials and browser approvals are external dependencies that cannot be
  proven only by unit tests.

## Customer conversations

No genuine customer interviews or sales conversations were conducted during this
repository build. `CUSTOMER_CONVERSATIONS.md` intentionally records this honestly
and does not present invented feedback as real evidence.

## If starting again

- Freeze the baseline UI and API contracts earlier.
- Add integration-test credentials to a dedicated test environment first.
- Capture screenshots and public/privacy evidence automatically.
- Reverify provider prices immediately before submission.
