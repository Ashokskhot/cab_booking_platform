# Cab Booking Platform — B2B Marketplace

A **modular monorepo** for a B2B cab-booking marketplace. This repository is the
Phase 1 foundation: tooling, workspace layout, shared configuration and
documentation. Applications and packages are intentionally **not scaffolded
yet** — their directories and manifests exist so the workspace resolves, and
each will be implemented in a later phase.

## Architecture

This is a **modular monolith**, not microservices. A single backend
(`apps/api`) owns the domain and data, and every client (driver, company, admin)
talks to it through one shared, typed API client.

```
cab-booking-platform/
├── apps/
│   ├── api/          # NestJS backend (domain + data)        — not scaffolded
│   ├── driver-app/   # Expo app for drivers                  — not scaffolded
│   ├── company-app/  # Expo app for companies (B2B)          — not scaffolded
│   └── admin-web/    # React + Vite admin console            — not scaffolded
├── packages/
│   ├── shared-types/ # Shared domain types / DTOs
│   ├── validation/   # Shared runtime validation schemas
│   ├── config/       # Shared tsconfig / lint / env presets
│   └── api-client/   # Typed HTTP client for apps → api
├── docs/             # Architecture & process documentation
├── .clinerules/      # Project rules for the Cline AI agent
├── turbo.json        # Turborepo task pipeline
├── pnpm-workspace.yaml
└── tsconfig.base.json
```

### Dependency direction

```
   driver-app ─┐
   company-app ┼──▶ @cab-booking/api-client ──▶ @cab-booking/api (HTTP)
   admin-web  ─┘            │
                            ▼
              @cab-booking/shared-types / validation / config
```

Rules of thumb:

- `apps/*` depend on `packages/*`, never the reverse.
- `packages/*` never depend on each other in cycles; keep the graph acyclic.
- Only `apps/api` talks to the database. Clients never touch data directly.

## Requirements

- **Node.js** `>=24` (validated on v24.20.0; see `.nvmrc`)
- **pnpm** `>=10` (validated on v10.34.9, pinned via `packageManager`)
- (Phase 1 does **not** require Docker, PostgreSQL or Redis.)

## Getting started

```bash
# 1. Use the pinned toolchain (optional but recommended)
corepack enable

# 2. Install workspace dependencies (creates the root lockfile)
pnpm install
```

## Development commands

All commands run across the whole workspace via Turborepo:

| Command             | Description                                              |
| ------------------- | -------------------------------------------------------- |
| `pnpm dev`          | Run all dev tasks (apps that define `dev`).              |
| `pnpm build`        | Build all packages/apps in dependency order.             |
| `pnpm lint`         | Lint all workspaces with the root ESLint config.         |
| `pnpm typecheck`    | Type-check all workspaces.                               |
| `pnpm test`         | Run all test tasks.                                      |
| `pnpm format`       | Format the repo with Prettier.                           |
| `pnpm format:check` | Verify formatting (used in CI).                          |
| `pnpm clean`        | Remove build outputs, `.turbo` cache and `node_modules`. |

Turborepo caches task outputs in `.turbo/` and respects the dependency graph,
so unchanged workspaces are skipped on repeat runs.

## Conventions

- **Language:** TypeScript everywhere, `strict` mode (see `tsconfig.base.json`).
- **Formatting:** Prettier (`.prettierrc.json`).
- **Linting:** ESLint 9 flat config (`eslint.config.mjs`) + typescript-eslint.
- **Module resolution:** `NodeNext` for Node packages; app configs may override.
- **AI agent rules:** see [`.clinerules/`](./.clinerules) — read these first
  before making changes.

## Status

- [x] Phase 1 — Monorepo foundation (this phase)
- [ ] Phase 2 — Backend (`apps/api`) scaffolding & domain
- [ ] Later phases — Apps, packages, data layer

See [`docs/`](./docs) for more.
