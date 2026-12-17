# Build Log

## Local validation

Date: 2026-12-17

The following commands were run from the repository root:

- `npm run lint` - 0 errors; 4 warnings in a generated modernization hook.
- `npx tsc --noEmit` - passed.
- `npm test` - 28 tests passed across 4 test files.
- `npm run build` - passed; Next.js production output completed successfully.

## Dependency validation

The repository includes `package-lock.json`. Use `npm ci` for a clean and reproducible
install. On Windows, use `npm.cmd` if PowerShell execution policy blocks `npm.ps1`.

## CI

`.github/workflows/ci.yml` runs lint, explicit TypeScript checking, tests, and a
production build on pushes and pull requests. A green commit is required before
submission.

## Live deployment

The deployed application is available at
[llm-saver.vercel.app](https://llm-saver.vercel.app). Live credentialed integrations
must be separately verified in a controlled test environment.
