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

## Writing regression tests

Use `// @vitest-environment jsdom` for tests that render React or use browser APIs;
pure helper tests can use the default environment. Query controls by their actual
accessible role and name. For example, the Grid/List segmented control uses radio
roles, while status-filter chips use buttons. Avoid copying Tailwind classes into
tests when a user-observable outcome can establish the contract.

Await async actions inside `act` and wait for observable state rather than sleeping.
Use deferred promises to test overlapping requests and verify that rejected writes
preserve the last confirmed data. Mock Supabase, clipboard access, object URLs, and
animation controllers rather than calling external services or the real clipboard.

Clean up rendered trees before restoring browser globals so effect cleanups can
still use their mocks. Restore mocked globals, environment values, storage methods,
and fake timers after each test. `vi.clearAllMocks()` clears call history; it does
not remove mock implementations. Reinitialize implementations required by each test.

`src/lib/workspace.typecheck.ts` contains compile-only record/table fixtures. It is
included by TypeScript and must never be invoked or imported into the application.
Run `pnpm typecheck` to verify both accepted calls and the documented
`@ts-expect-error` cases. Vitest alone does not verify these type constraints.
