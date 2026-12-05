# Phase Release Workflow

Use this workflow at the end of every development phase to verify,
document, and prepare the work for commit.

Never commit or push without explicit approval.

---

## Step 1: Review All Changes

```bash
git status
git diff --stat
git diff --check
```

- Confirm all changed files are related to the current phase.
- Confirm no unrelated files were modified.
- Confirm no `.env` files, secrets, or credentials are present.
- Confirm no build output, caches, or `node_modules` are staged.

## Step 2: Run Verification Checks

Run all applicable checks for the affected workspace(s):

```bash
# TypeScript typecheck
pnpm --filter @cab-booking/api typecheck

# Lint
pnpm --filter @cab-booking/api lint

# Unit tests
pnpm --filter @cab-booking/api test

# Integration tests (uses cab_booking_test database only)
pnpm --filter @cab-booking/api test:integration

# Production build
pnpm --filter @cab-booking/api build
```

Record results:

| Check | Command | Result |
|-------|---------|--------|
| Typecheck | `pnpm --filter @cab-booking/api typecheck` | PASS / FAIL / NOT RUN |
| Lint | `pnpm --filter @cab-booking/api lint` | PASS / FAIL / NOT RUN |
| Unit tests | `pnpm --filter @cab-booking/api test` | PASS / FAIL / NOT RUN |
| Integration tests | `pnpm --filter @cab-booking/api test:integration` | PASS / FAIL / NOT RUN |
| Build | `pnpm --filter @cab-booking/api build` | PASS / FAIL / NOT RUN |

Never claim a check passed unless it was actually executed.

## Step 3: Update Existing Documentation

Update documentation in its current location. Do not move or reorganize files.

| Document | Update When |
|----------|-------------|
| `docs/PROJECT_STATUS.md` | Phase status changes, modules completed/in-progress |
| `docs/DEVELOPMENT_LOG.md` | Phase completed, significant work finished |
| `docs/ARCHITECTURE.md` | Architecture changes, new modules, dependency graph changes |
| `docs/ARCHITECTURE_DECISIONS.md` | New architectural decisions (ADR format) |
| `docs/ROADMAP.md` | Phase priorities, dependencies change |
| `README.md` | Setup, commands, stack, or progress changes |
| `.clinerules/02-coding-standards.md` | New coding conventions introduced |

Follow the documentation workflow in `.clinerules/05-documentation.md`.

## Step 4: Inspect Git Diff and Check for Secrets

```bash
git diff
git diff --check
```

- Verify no passwords, API keys, or JWT secrets are present.
- Verify environment variable values use placeholders only.
- Verify no debugging code or temporary files remain.
- Verify no unnecessary dependencies were added.

## Step 5: Prepare a Conventional Commit Message

Format: `<type>(<scope>): <description>`

Examples:

- `feat(auth): implement authentication foundation`
- `feat(api): add company registration endpoint`
- `fix(auth): resolve refresh token rotation bug`
- `docs(architecture): document modular monolith standards`

Prefer one meaningful phase-level commit when the phase is cohesive.

## Step 6: Report Push Readiness

Provide a phase completion report with:

1. Phase name and status.
2. Implemented functionality.
3. Files changed.
4. Documentation updated.
5. Unit test results.
6. Integration test results.
7. Typecheck result.
8. Lint result.
9. Build result.
10. Known limitations.
11. Recommended commit message.
12. Git push readiness.

---

### Constraints

- Never commit or push without explicit approval.
- Do not introduce unrelated refactoring changes.
- Do not document planned features as implemented.
- If any required check has not been run, explicitly report it as NOT RUN.
