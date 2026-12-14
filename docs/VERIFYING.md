# Verifying changes

Use the pnpm version declared in `package.json` and Node.js 22.12 or newer.
Install the committed dependency versions with `pnpm install --frozen-lockfile`.

Run `pnpm check` before pushing changes. It runs the test suite first, stops if a test fails,
then runs the TypeScript checks and production build. Build output goes to `dist/` and is not committed.

Unit tests mock Supabase and require no project credentials or manual dashboard steps.
Keep real environment values in the ignored `.env` file; `.env.example` documents the expected names.

The test script limits parallel workers to two. Running every DOM test file at once
can exhaust local resources and trigger unrelated test timeouts. Keep the existing
timeouts and assertions; use `pnpm test` for the bounded full-suite run.

For focused checks, use `pnpm exec vitest run` followed by the relevant test files.
Calendar-date changes should cover local midnight, adjacent months, New Year, leap day,
and daylight-saving transitions. GitHub Actions runs the complete checks in `Asia/Manila`
and `America/Los_Angeles` on pushes to `main` and pull requests.

Keep regression tests with the change they protect. For code-only maintenance, preserve
the existing component structure, Tailwind classes, design tokens, and responsive layout.
