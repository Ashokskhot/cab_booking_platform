# Cab Booking Platform — Permanent Project Standards

These rules apply to every development task and phase. They consolidate the
individual `.clinerules/` rule files (01-architecture through 05-documentation)
into a single reference document.

## 1. Architecture Stability — Mandatory

- Preserve the existing repository folder structure.
- Never reorganize, rename, move or delete folders for stylistic reasons.
- Do not introduce new architectural patterns without approval.
- Do not create duplicate documentation or configuration files.
- Inspect existing files before creating new ones.
- Make the smallest possible changes.
- Ask for approval before any structural changes.

## 2. Project Architecture

- Modular monolith for the MVP.
- Feature-first organization.
- No microservices initially.
- Keep controllers thin and business logic in services.
- Use dependency injection.
- Keep feature-specific code inside its existing module.
- Reuse shared code only when genuinely appropriate.
- Avoid unnecessary abstractions and overengineering.

## 3. Technology Standards

- Backend: NestJS 12, TypeScript, Prisma 7, PostgreSQL 16 and PostGIS.
- Driver app: React Native + Expo.
- Company app: React Native + Expo.
- Admin web: React + Vite.
- Monorepo: pnpm + Turborepo.
- Redis/BullMQ and Socket.IO for future requirements.

Do not upgrade dependencies or change technologies without explaining the reason
and obtaining approval.

## 4. Coding Standards

- TypeScript strict mode.
- ESM modules.
- Use `.js` extensions in relative imports where required by NodeNext.
- Use `import type` for type-only imports.
- Avoid `any` and unsafe type assertions.
- Validate API inputs through DTOs.
- Use appropriate NestJS exceptions.
- Keep naming and formatting consistent with existing code.
- Avoid duplicate business logic.
- Never hardcode secrets or credentials.

## 5. Security Standards

- Argon2id password hashing.
- Secure JWT access-token handling.
- Refresh-token rotation and reuse detection.
- Store refresh-token hashes, never plaintext tokens.
- Role-based authorization.
- Validate account status before allowing protected operations.
- Use transactions for related database operations.
- Never expose passwords, token hashes or sensitive internal fields.
- Protect Super Admin operations.

## 6. Database Standards

- Prisma schema is the source of truth.
- Use migrations for schema changes.
- Never modify an already-applied migration.
- Use appropriate indexes, constraints and foreign keys.
- Use explicit deletion behavior.
- Do not run destructive database commands without approval.
- Integration tests must use only `cab_booking_test`.
- Never run test cleanup against development or production databases.

## 7. Testing Requirements

For backend changes, run applicable checks:

- ESLint.
- Unit tests.
- PostgreSQL integration tests.
- TypeScript typecheck.
- Production build.

Add tests for successful flows, failures, authorization, validation and
important edge cases.

Never claim tests passed unless they were actually executed.

Do not claim concurrency correctness based on one execution alone.

## 8. Documentation Requirements

After every completed phase:

- Update existing README/documentation in its current location.
- Update API documentation for implemented endpoints.
- Update database documentation for schema changes.
- Update architecture decisions for significant decisions.
- Update the existing changelog, if present.
- Record implemented features, tests and known limitations.

Do not document planned features as implemented.

Do not introduce a new documentation folder structure.

## 9. Development Workflow

For every new task:

1. Inspect existing implementation and repository structure.
2. Check Git status before editing.
3. Understand related modules and dependencies.
4. Identify the smallest implementation scope.
5. Explain the plan before implementation.
6. Wait for approval for significant changes.
7. Implement incrementally.
8. Run relevant tests and checks.
9. Update existing documentation.
10. Review the final Git diff.

Do not start the next phase unless explicitly requested.

## 10. Git Workflow

- Work on the existing branch unless instructed otherwise.
- Never overwrite unrelated user changes.
- Never use `git reset --hard`, force push or destructive Git commands without explicit approval.
- Never stage unrelated files.
- Never commit or push automatically.
- Prepare a conventional commit message after phase completion.
- Wait for explicit approval before `git add`, `git commit` and `git push`.

## 11. Phase Completion Report

At the end of each phase, report:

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

A phase is complete only when implementation, required verification and
documentation are complete.

If any required check has not been run, explicitly report it as NOT RUN.

## 12. Most Important Instruction

Maintain one consistent architecture and folder structure throughout this
project.

Prefer incremental, maintainable development over repeated restructuring.

Never silently expand the scope of a task.

---

### Related Rule Files

These permanent standards are expanded in the individual rule files:

| File | Scope |
|------|-------|
| `.clinerules/01-architecture.md` | Monorepo shape, dependency direction, package responsibilities |
| `.clinerules/02-coding-standards.md` | TypeScript, ESM, formatting, linting, naming, NestJS DI |
| `.clinerules/03-database-safety.md` | Database ownership, migrations, destructive operations, data integrity |
| `.clinerules/04-testing.md` | Testing principles, layout, naming, running, coverage |
| `.clinerules/05-documentation.md` | Documentation workflow, required files, consistency rules, templates |
