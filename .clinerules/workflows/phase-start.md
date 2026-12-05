# Phase Start Workflow

Use this workflow at the beginning of every new development phase or task.
Do not modify application code during planning.

---

## Step 1: Inspect Git Status and Branch

```bash
git status
git branch --show-current
git log --oneline -5
```

- Confirm you are on the intended branch.
- Confirm the working tree is clean (no uncommitted changes from prior work).
- Note the latest commit hash for reference.

## Step 2: Read Relevant Existing Documentation

Read all applicable files before planning:

- `.clinerules/project-standards.md` — permanent project rules
- `.clinerules/01-architecture.md` — architecture rules
- `.clinerules/02-coding-standards.md` — coding conventions
- `.clinerules/03-database-safety.md` — database safety rules
- `.clinerules/04-testing.md` — testing standards
- `.clinerules/05-documentation.md` — documentation workflow

Also read any docs relevant to the work scope:

- `docs/PROJECT_STATUS.md` — current phase and completion status
- `docs/ARCHITECTURE.md` — system architecture
- `docs/ARCHITECTURE_DECISIONS.md` — prior ADRs
- `docs/ROADMAP.md` — upcoming phases and dependencies

## Step 3: Inspect Affected Modules and Existing Patterns

- List files in the affected module(s).
- Read representative existing files to understand conventions (imports, DTOs, guards, services, etc.).
- Check `apps/api/package.json` for existing dependencies.
- Check `apps/api/tsconfig.json` for TypeScript configuration.
- Check `apps/api/prisma/schema.prisma` if database changes are involved.

## Step 4: Identify Requirements and Dependencies

Document:

- Functional requirements (endpoints, business logic).
- Non-functional requirements (security, validation, authorization).
- New dependencies (npm packages, if any — justify each).
- Dependencies on other modules or phases.
- Environment variables needed.

## Step 5: Prepare a Phased Implementation Plan

Break the work into logical steps. For each step:

- Describe what will be implemented.
- List files to be created or modified.
- Identify verification method (typecheck, lint, tests).

Example structure:

```
Step 1: Create DTOs
- Create apps/api/src/auth/dto/register.dto.ts
- Verify: typecheck

Step 2: Implement service
- Create apps/api/src/auth/auth.service.ts
- Verify: typecheck, unit tests

Step 3: Implement controller
- Create apps/api/src/auth/auth.controller.ts
- Verify: typecheck, unit tests
```

## Step 6: Identify Impacts

| Area | Impact | Details |
|------|--------|---------|
| Database | None / Migration / Schema change | Describe |
| API | New endpoint / Modified endpoint | Method, path, auth requirement |
| Security | Argon2id / JWT / Role guard / Refresh token | Describe |
| Testing | Unit / Integration / None | Test files to create |

## Step 7: Present Plan and Wait for Approval

Summarize the plan, impacts, and dependencies. Wait for explicit approval
before implementing any code.

---

### Constraints

- Do not modify application code during planning.
- Do not change the existing folder structure.
- Make the smallest possible changes.
- Ask for approval before any structural changes.
