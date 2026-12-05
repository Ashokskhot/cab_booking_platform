# Documentation Rules — Cab Booking Platform

## 1. Mandatory Documentation Workflow

Documentation maintenance is a permanent requirement for every development task and phase. No code change is considered complete without corresponding documentation updates.

### Before Implementation

The coding agent must:

1. **Read all relevant `.clinerules` files** — especially `02-coding-standards.md`, `01-architecture.md`, and any phase-specific rules.
2. **Read the relevant architecture and project documentation** — `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`, `docs/PROJECT_STATUS.md`, `docs/ARCHITECTURE_DECISIONS.md`.
3. **Identify whether the requested work introduces a new architectural decision or coding convention**.
4. **Identify which documents will need updating** based on the work scope.

### During Implementation

Whenever a new decision is made or agreed upon:

1. **Update `.clinerules/02-coding-standards.md`** if it introduces or changes a coding convention.
2. **Update `docs/ARCHITECTURE_DECISIONS.md`** if it introduces or changes an architectural or technology decision. Record new decisions with ADR numbering; mark previous decisions as superseded when necessary.
3. **Update `docs/ARCHITECTURE.md`** if the actual system architecture changes (module boundaries, data flow, dependency graph).
4. **Update relevant feature documentation** — e.g., auth endpoints in Swagger, API surface changes.

**Do not wait until the end of a large phase to record important decisions.** Record them as they are made.

### After Implementation

Before declaring a task complete:

1. **Update `docs/PROJECT_STATUS.md`** — reflect current development phase, completed/in-progress/pending modules, verification status.
2. **Update `docs/DEVELOPMENT_LOG.md`** — add chronological entry for the completed phase:
   - Date.
   - Phase.
   - Work completed.
   - Important files or modules affected.
   - Database changes, if any.
   - Tests and verification performed.
   - Commit reference, when available.
3. **Update `docs/README.md`** if project overview, setup, commands, stack or progress information has changed.
4. **Update `docs/ROADMAP.md`** if phase status, priorities or dependencies have changed.
5. **Update architecture and coding standards** where applicable — ensure implementation matches documented conventions.
6. **Verify that documentation matches the implementation** — run through the actual code and confirm all documented features exist.
7. **Check Git diff** to ensure documentation changes are included in the commit.

### Completion Checklist

A task must not be reported as fully complete until:

- [ ] Implementation is complete.
- [ ] Typecheck passes.
- [ ] Relevant tests pass.
- [ ] Lint passes.
- [ ] Relevant coding standards are updated.
- [ ] Architecture decisions are recorded where applicable (in `ARCHITECTURE_DECISIONS.md`).
- [ ] Project status is updated (`PROJECT_STATUS.md`).
- [ ] Development log is updated (`DEVELOPMENT_LOG.md`).
- [ ] README is updated when applicable (overview, setup, commands, progress).
- [ ] Documentation and implementation are consistent.

**If a document does not need updating, explicitly state why in the final report.**

Do not invent test results or claim that documentation has been updated when it has not.

## 2. Required Documentation Files

The following files must exist and be kept up to date:

| File | Purpose | Updated By |
|------|---------|------------|
| `docs/PROJECT_STATUS.md` | Current development phase, completed/in-progress/pending modules, verification status | Current phase coder |
| `docs/ARCHITECTURE.md` | Monorepo structure, applications, packages, backend architecture, auth architecture | Architecture lead / phase coder |
| `docs/ARCHITECTURE_DECISIONS.md` | Record of architectural decisions (ADRs) | Architecture lead / when new decisions made |
| `docs/DEVELOPMENT_LOG.md` | Chronological development history per phase | Phase coder |
| `docs/ROADMAP.md` | Upcoming phases and their dependencies | Architecture lead / phase planning |
| `README.md` (root) | Entry point: project overview, setup, commands, stack, status | Phase coder / release manager |

## 3. Documentation Consistency Rules

- **Never invent test results** — if tests are not run, document that they have not been run, do not claim they pass.
- **Never claim documentation has been updated when it has not** — the completion checklist requires actual file updates.
- **Documentation must reflect actual repository state** — before marking a task complete, verify that docs match the code.
- **No secrets or actual credentials** in documentation — environment variable values should use placeholders (e.g., `replace-with-a-long-random-secret`).
- **Relative imports in docs** should use the `.js` extension convention consistent with the codebase.
- **Package names** should use the `@cab-booking/<name>` scoped format.
- **Status uses**: COMPLETED, IN PROGRESS, PLANNED, BLOCKED — consistently across all docs.

## 4. Updating Documents Workflow

### When to Update Each Document

| Document | Trigger | Example |
|----------|---------|---------|
| `PROJECT_STATUS.md` | Phase changes, completed modules, verification status | Moving from "In Progress" to "Completed" for a phase |
| `ARCHITECTURE.md` | Architecture changes, new packages, dependency graph changes | Adding a new package to the monorepo |
| `ARCHITECTURE_DECISIONS.md` | New architectural decision, technology switch | Switching from bcrypt to Argon2id (ADR-004) |
| `DEVELOPMENT_LOG.md` | Phase completion, significant work finished | Completing Phase 2E authentication |
| `ROADMAP.md` | Phase priorities change, new phases added, dependencies shifted | Adding Phase 3 to the roadmap |
| `README.md` | Setup changes, stack updates, progress updates | Adding new development command, updating status badge |

### Documentation Update Procedure

1. Make the code changes.
2. Run typecheck, lint, and tests to verify the implementation.
3. Update the relevant documentation files.
4. Verify the documentation changes are included in the Git diff.
5. Report in the final summary what was implemented and what documentation was updated.

## 5. Documentation Templates

### PROJECT_STATUS.md Quick Format

```
# Project Status — Cab Booking Platform

## Current Development Phase
**Phase X — [Description]**

## Completed Phases
- Phase 1 — [what was delivered]

## Current In-Progress Phase
- **Phase X** — [description]
  - Status: **[Completed/In Progress/Blocked]**
  - [List of delivered features]
  - [List of remaining work]

## Completed Modules & Features
- ✅ [feature 1]
- ✅ [feature 2]

## Incomplete Modules & Features
- ⏳ [remaining work]

## Known Technical Issues
- [issue 1]
- [issue 2]

## Latest Verification Status
- Typecheck: [passing/failing]
- Lint: [passing/failing]
- Tests: [passed/not yet run]

## Last Updated
[YYYY-MM-DD]
```

### ARCHITECTURE_DECISIONS.md ADR Format

```
## ADR-XXX: [Title]

- **Date**: [YYYY-MM-DD]
- **Context**: [problem description]
- **Decision**: [what was decided]
- **Reasoning**: [why this decision]
- **Alternatives considered**: [options rejected and why]
- **Consequences**: [positive and negative outcomes]
- **Status**: Accepted | Superseded | Rejected
```
