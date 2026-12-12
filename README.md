# Cab Booking Platform — B2B Marketplace

A **modular monorepo** for a B2B cab-booking marketplace.

## MVP Scope

A **B2B vehicle outsourcing and corporate employee transportation marketplace** connecting travel companies with independent drivers.

The MVP has three roles:

- **SUPER_ADMIN** — Manages platform operations, approvals, compliance and administration through the React Admin Web application.
- **TRAVEL_COMPANY** — Creates and manages transportation requirements and bookings through the Expo mobile application.
- **DRIVER** — Manages their profile, vehicle, documents and assigned transportation jobs through the Expo mobile application.

### Development Progress

- Phase 1: Project Foundation — completed.
- Phase 2: Identity and Authentication — completed.
- Phase 3: Super Admin Management and Audit Logging — completed.
- Admin Web Operations Portal — in progress.
- Marketplace booking, dispatch and trip management — pending.
- Driver and Travel Company mobile workflows — pending.

**Future B2C consumer ride-hailing is explicitly outside the current MVP scope.**

## Architecture

This is a **modular monolith**, not microservices. A single backend
(`apps/api`) owns the domain and data, and every client (driver, company, admin)
talks to it through one shared, typed API client.

```
cab-booking-platform/
├── apps/
│   ├── api/              # NestJS backend (domain + data)     — implemented
│   ├── driver-app/       # Expo app for drivers               — planned
│   ├── company-app/      # Expo app for companies (B2B)       — planned
│   └── admin-web/        # React + Vite admin console         — in progress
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
| [`docs/PROJECT_STATUS.md`](docs/PROJECT_STATUS.md) | Current development phase, completed/in-progress/pending modules |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Monorepo structure, applications, packages, architecture overview |
| [`docs/ARCHITECTURE_DECISIONS.md`](docs/ARCHITECTURE_DECISIONS.md) | Record of architectural decisions (ADRs) |
| [`docs/DEVELOPMENT_LOG.md`](docs/DEVELOPMENT_LOG.md) | Chronological development history per phase |
| [`docs/ROADMAP.md`](docs/ROADMAP.md) | Upcoming phases and their dependencies |
| [`.clinerules/05-documentation.md`](.clinerules/05-documentation.md) | Mandatory documentation workflow rules |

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

**The MVP is under development and is not yet complete.**

### Completed
- [x] Phase 1 — Project Foundation
- [x] Phase 2 — Identity and Authentication
- [x] Phase 3 — Super Admin Management and Audit Logging

### In Progress
- [ ] Admin Web Operations Portal

### Pending
- [ ] Company and Driver Expo application workflows
- [ ] Transportation requirement creation and publishing
- [ ] Driver job discovery and booking assignment
- [ ] Booking lifecycle and trip management
- [ ] Notifications and real-time updates
- [ ] Payment records and platform fee management
- [ ] Operational reporting and platform analytics
- [ ] Production readiness and MVP release verification

See [`docs/PROJECT_STATUS.md`](docs/PROJECT_STATUS.md) for detailed implementation status and verification results.

## API Client

The typed HTTP client is available at `packages/api-client/`. It provides
type-safe endpoints for all apps communicating with the backend.

## Conventions

- **Language**: TypeScript everywhere, `strict` mode (see `tsconfig.base.json`).
- **Formatting**: Prettier (`.prettierrc.json`).
- **Linting**: ESLint 9 flat config (`eslint.config.mjs`) + typescript-eslint.
- **Module resolution**: `NodeNext` for Node packages; all relative imports use `.js` extension.
- **AI agent rules**: see [`.clinerules/`](.clinerules) — read these before making changes.
- **ESM convention**: Native ESM with `"type": "module"`. Relative imports include `.js` extension (e.g., `import { X } from './foo.js'`). Package imports do not.

## Authentication and Identity

The authentication foundation is implemented in `apps/api/src/auth/`.

### Available Endpoints

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/v1/auth/register/company` | Travel company registration |
| POST | `/api/v1/auth/register/driver` | Driver registration |
| POST | `/api/v1/auth/login` | User login |
| POST | `/api/v1/auth/refresh` | Refresh access token |
| POST | `/api/v1/auth/logout` | Revoke refresh token |
| GET | `/api/v1/auth/me` | Retrieve authenticated user profile |

### Security

- Argon2id password hashing.
- JWT access tokens with configurable expiry.
- Refresh token rotation with atomic database operations.
- Refresh tokens stored as SHA-256 hashes.
- Token-family-specific refresh-token reuse detection.
- Independent login sessions remain isolated from one another.
- Role-based authorization for SUPER_ADMIN, TRAVEL_COMPANY and DRIVER.
- Account-status validation for pending approval and verification states.

### Environment Variables

Configure authentication using `apps/api/.env.example`.

- `JWT_ACCESS_SECRET` — Secret used to sign access tokens.
- `JWT_ACCESS_EXPIRES_IN` — Access token expiry (default: `15m`).
- `JWT_REFRESH_EXPIRES_IN_DAYS` — Refresh token expiry in days (default: `30`).

## Package Responsibilities

- `packages/shared-types` — domain types, DTOs, enums. No runtime logic.
- `packages/validation` — runtime validation schemas derived from the types.
- `packages/config` — shared tsconfig / lint / env presets.
- `packages/api-client` — the single typed HTTP client used by all apps.

## Roadmap

The project is being developed incrementally, with the B2B marketplace as the primary MVP.

| Phase / Milestone | Status |
|---|---|
| Phase 1 — Project Foundation | Completed |
| Phase 2 — Identity and Authentication | Completed |
| Phase 3 — Super Admin Management and Audit Logging | Completed |
| Admin Web Operations Portal | In progress |
| Company and Driver Mobile Workflows | Pending |
| Transportation Requirements and Booking Management | Pending |
| Driver Discovery, Dispatch and Trip Management | Pending |
| Notifications and Real-Time Updates | Pending |
| Payment Records and Platform Fees | Pending |
| Operational Reporting and Analytics | Pending |
| Production Readiness and MVP Release | Pending |

**Future B2C consumer ride-hailing is outside the current MVP scope.**

See [`docs/ROADMAP.md`](docs/ROADMAP.md) for the detailed roadmap and [`docs/PROJECT_STATUS.md`](docs/PROJECT_STATUS.md) for current implementation progress.
