# Testing

Testing is scaffolded in later phases; these standards apply to all tests.

## Principles

- Every bug fix ships with a test that fails before and passes after.
- New features include tests for the happy path and key edge/error cases.
- Tests must be deterministic — no reliance on wall-clock, network, or order.

## Layout & naming

- Co-locate unit tests next to code as `*.spec.ts` / `*.test.ts`, or under a
  `test/` directory per workspace.
- Name tests after behavior: `it('rejects an over-capacity booking')`.
- Use the workspace's `test` script so Turborepo can run them via `pnpm test`.

## What to test

- `packages/*`: pure logic and validation — unit tests, high coverage.
- `apps/api`: request/response and domain behavior; mock external I/O.
- Apps (Expo/React): critical components and flows, not every presentational
  detail.

## Running

- Run the whole suite with `pnpm test` (Turborepo runs all workspace tests).
- Run a single workspace with `pnpm --filter <pkg> test`.
- Type and lint must pass before tests are considered green:
  `pnpm typecheck && pnpm lint`.

## Coverage & CI

- Aim for meaningful coverage on domain/validation code; don't chase 100%.
- `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test` are the CI
  gate for every change.
