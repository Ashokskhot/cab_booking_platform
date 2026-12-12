# Cab Booking Platform — B2B Marketplace

A **modular monorepo** for a B2B cab-booking marketplace.

## MVP Scope

B2B vehicle outsourcing and corporate employee transportation marketplace.
- Phase 1: Monorepo foundation (completed)
- Phase 2D: Identity database schema (completed)
- Phase 2E: Authentication implementation (in progress)
- Later phases: B2C ride-hailing, full user management, admin console

**Future B2C consumer authentication is outside the MVP scope.**

## Architecture

This is a **modular monolith**, not microservices. A single backend
(`apps/api`) owns the domain and data, and every client (driver, company, admin)
talks to it through one shared, typed API client.

```
cab-booking-platform/
├── apps/
│   ├── api/              # NestJS backend (domain + data)          — implemented
│   ├── driver-app/       # Expo app for drivers               — planned
│   ├── company-app/      # Expo app for companies (B2B)       — planned
│   └── admin-web/        # React + Vite admin console          — planned
├── packages/
│   ├── shared-types/     # Shared domain types / DTOs
│   ├── validation/       # Shared runtime validation schemas
│   ├── config/           # Shared tsconfig / lint / env presets
│   ├── api-client/       # Typed HTTP client for apps → api
│   └── design-tokens/    # Framework-independent brand and theme tokens
├── docs/                 # Architecture & process documentation
├── .clinerules/          # Project rules for the AI agent
├── turbo.json            # Turborepo task pipeline
├── pnpm-workspace.yaml
└── tsconfig.base.json
```

### Dependency direction

```text
   driver-app ─┐
   company-app ┼──▶ @cab-booking/api-client ──▶ @cab-booking/api (HTTP)
   admin-web  ─┘            │
                            ▼
              @cab-booking/shared-types / validation / config
```

- `apps/*` depend on `packages/*`, never the reverse.
- `packages/*` must **never** depend on `apps/*`.
- Do not create circular dependencies between packages.
- `@cab-booking/design-tokens` contains values and themes only; keep UI
  components in the consuming applications.
- Only `apps/api` is allowed to access the database. Clients go through the API.

## Technology Stack

- **Monorepo**: pnpm workspace + Turborepo
- **Backend**: NestJS 12 (native ESM)
- **Language**: TypeScript (strict mode)
- **Module resolution**: `NodeNext` for all packages
- **Database**: PostgreSQL + PostGIS
- **ORM**: Prisma 7 with `@prisma/adapter-pg`
- **Validation**: `class-validator` + `class-transformer`
- **Password hashing**: Argon2id (`argon2` package)
- **Cache/queue**: Redis + BullMQ (planned for later phases)
- **Testing**: Jest 30 + ts-jest
- **Container/ORM**: Docker (not required for Phase 1)
- **Node.js**: `>=24` (validated on v24.20.0; see `.nvmrc`)
- **pnpm**: `>=10` (validated on v10.34.9, pinned via `packageManager`)

## Documentation

Project documentation lives in the `docs/` directory and is maintained
per the rules in `.clinerules/05-documentation.md`.

Key documentation files:

| Document | Purpose |
|---|---|
| [`docs/PROJECT_STATUS.md`](../docs/PROJECT_STATUS.md) | Current development phase, completed/in-progress/pending modules |
| [`docs/ARCHITECTURE.md`](../docs/ARCHITECTURE.md) | Monorepo structure, applications, packages, architecture overview |
| [`docs/ARCHITECTURE_DECISIONS.md`](../docs/ARCHITECTURE_DECISIONS.md) | Record of architectural decisions (ADRs) |
| [`docs/DEVELOPMENT_LOG.md`](../docs/DEVELOPMENT_LOG.md) | Chronological development history per phase |
| [`docs/ROADMAP.md`](../docs/ROADMAP.md) | Upcoming phases and their dependencies |
| [`.clinerules/05-documentation.md`](../.clinerules/05-documentation.md) | Mandatory documentation workflow rules |

See also `.clinerules/` for engineering rules the AI agent and contributors must follow.

## Getting started

```bash
# 1. Use the pinned toolchain (optional but recommended)
corepack enable

# 2. Install workspace dependencies (creates the root lockfile)
pnpm install
```

### Environment configuration

```bash
# 1. Copy the .env.example and set your DATABASE_URL
cp apps/api/.env.example apps/api/.env
# Edit apps/api/.env with your PostgreSQL connection string

# 2. Generate Prisma Client
pnpm --filter @cab-booking/api prisma:generate

# 3. Build the API
pnpm --filter @cab-booking/api build

# 4. Start the API
pnpm --filter @cab-booking/api dev

# 5. Verify health
curl http://localhost:3000/api/v1/health
curl http://localhost:3000/api/v1/health/database
```

## Development commands

All commands run across the whole workspace via Turborepo:

| Command | Description |
| --- | --- |
| `pnpm dev` | Run all dev tasks (apps that define `dev`). |
| `pnpm build` | Build all packages/apps in dependency order. |
| `pnpm lint` | Lint all workspaces with the root ESLint config. |
| `pnpm typecheck` | Type-check all workspaces. |
| `pnpm test` | Run all test tasks. |
| `pnpm format` | Format the repo with Prettier. |
| `pnpm format:check` | Verify formatting (used in CI). |
| `pnpm clean` | Remove build outputs, `.turbo` cache and `node_modules`. |

Turborepo caches task outputs in `.turbo/` and respects the dependency graph,
so unchanged workspaces are skipped on repeat runs.

## Status

- [x] Phase 1 — Monorepo foundation (completed)
- [x] Phase 2D — Identity database schema (completed)
- [ ] Phase 2E — Authentication implementation (in progress)
- [ ] Phase 3 — Company approval workflow (planned)
- [ ] Phase 4 — Driver document upload and verification (planned)
- [ ] Later phases — Apps, packages, data layer

See [`docs/PROJECT_STATUS.md`](../docs/PROJECT_STATUS.md) for detailed phase status.

## API Client

The typed HTTP client is available at `packages/api-client/`. It provides
type-safe endpoints for all apps communicating with the backend.

## Conventions

- **Language**: TypeScript everywhere, `strict` mode (see `tsconfig.base.json`).
- **Formatting**: Prettier (`.prettierrc.json`).
- **Linting**: ESLint 9 flat config (`eslint.config.mjs`) + typescript-eslint.
- **Module resolution**: `NodeNext` for Node packages; all relative imports use `.js` extension.
- **AI agent rules**: see [`.clinerules/`](../.clinerules) — read these before making changes.
- **ESM convention**: Native ESM with `"type": "module"`. Relative imports include `.js` extension (e.g., `import { X } from './foo.js'`). Package imports do not.

## Authentication (Phase 2E)

Authentication foundation is being implemented in `apps/api/src/auth/`.

Endpoints:
- `POST /api/v1/auth/register/company` — Travel company registration (awaiting super admin approval)
- `POST /api/v1/auth/register/driver` — Driver registration (awaiting verification)
- `POST /api/v1/auth/login` — User login (JWT access + refresh tokens)
- `POST /api/v1/auth/refresh` — Refresh access token
- `POST /api/v1/auth/logout` — User logout (revoke refresh token)
- `GET /api/v1/auth/me` — Get current user profile

Security:
- Argon2id for password hashing
- JWT access tokens (short-lived, configurable expiry)
- Refresh token rotation with atomic DB operations
- Role-based authorization (SUPER_ADMIN, TRAVEL_COMPANY, DRIVER)
- Account status checking (PENDING_APPROVAL, PENDING_VERIFICATION denied)
- Refresh token reuse detection revokes all active tokens for user

Environment variables (in `apps/api/.env.example`):
- `JWT_ACCESS_SECRET` — secret for signing access tokens
- `JWT_ACCESS_EXPIRES_IN` — access token expiry (default: `15m`)
- `JWT_REFRESH_EXPIRES_IN_DAYS` — refresh token expiry (default: `30`)

## Package Responsibilities

- `packages/shared-types` — domain types, DTOs, enums. No runtime logic.
- `packages/validation` — runtime validation schemas derived from the types.
- `packages/config` — shared tsconfig / lint / env presets.
- `packages/api-client` — the single typed HTTP client used by all apps.

## Known Issues

- ESM import extensions (.js) need consistent application in new auth files
- TypeScript type resolution for new modules is being verified
- Authentication unit tests not yet implemented

## Roadmap

- Phase 2E: Authentication implementation (in progress) ✅
- Phase 3: Company approval workflow (planned)
- Phase 4: Driver document upload and verification (planned)
- Phase 5: B2C consumer authentication (out of MVP scope)
- Phase 6: Full user management and profile settings (planned)

See [`docs/ROADMAP.md`](../docs/ROADMAP.md) for the full roadmap.
