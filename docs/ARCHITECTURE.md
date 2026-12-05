# Architecture — Cab Booking Platform

## Monorepo Structure

This is a **modular monolith** using pnpm workspaces + Turborepo.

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
│   └── api-client/       # Typed HTTP client for apps → api
├── docs/                 # Architecture & process documentation
├── .clinerules/          # Project rules for the AI agent
├── turbo.json            # Turborepo task pipeline
├── pnpm-workspace.yaml
└── tsconfig.base.json
```

## Dependency Direction (must stay acyclic)

```
   driver-app ─┐
   company-app ┼──▶ @cab-booking/api-client ──▶ @cab-booking/api (HTTP)
   admin-web  ─┘            │
                            ▼
              @cab-booking/shared-types / validation / config
```

- `apps/*` may depend on `packages/*`.
- `packages/*` must **never** depend on `apps/*`.
- Do not create circular dependencies between packages.
- Only `apps/api` is allowed to access the database. Clients go through the API.

## Applications

### `apps/api` — NestJS Backend
- **Framework**: NestJS 12 (native ESM)
- **Language**: TypeScript strict mode
- **Module system**: Modular monolith
- **Dependency injection**: Class-based with runtime imports
- **Database**: PostgreSQL + Prisma 7 with `@prisma/adapter-pg`
- **PostGIS**: Spatial extensions for location data
- **Authentication**: JWT access tokens + refresh token rotation
- **Validation**: `@nestjs/common` + `class-validator` + `class-transformer`
- **Security**: Helmet, Argon2id password hashing, rate limiting
- **API Documentation**: Swagger/OpenAPI
- **Key responsibility**: Owns the domain and database; all client requests go through this API

### `apps/driver-app` — Expo (planned)
- Mobile application for drivers
- Will consume `@cab-booking/api-client`

### `apps/company-app` — Expo (planned)
- B2B corporate transportation management
- Will consume `@cab-booking/api-client`

### `apps/admin-web` — React + Vite (planned)
- Administrative console
- Will consume `@cab-booking/api-client`

## Packages

### `packages/shared-types`
- **Purpose**: Central package for contracts shared between applications
- **Contents**: Domain types, DTOs, enums
- **Responsibility**: No runtime logic — pure types
- **Exports**: Organized through package entry point (`src/index.ts`)
- **Rule**: Do not import a type from this package unless it is actually exported

### `packages/validation`
- **Purpose**: Runtime validation schemas derived from shared types
- **Contents**: class-validator DTO schemas
- **Rule**: Schemas should be derived from `packages/shared-types` definitions

### `packages/config`
- **Purpose**: Shared tsconfig / lint / env presets
- **Contents**: tsconfig base, ESLint config, environment validation
- **Rule**: All apps inherit from base configuration

### `packages/api-client`
- **Purpose**: Typed HTTP client for apps → api communication
- **Contents**: Axios/fetch wrapper with type-safe endpoints
- **Rule**: Single source of truth for API communication from apps to backend

## Backend Architecture

### NestJS 12 Module Structure

```
apps/api/src/
├── auth/                 # Authentication foundation (Phase 2E)
│   ├── auth.module.ts
│   ├── auth.controller.ts
│   ├── auth.service.ts
│   ├── dto/              # DTOs for auth requests/responses
│   ├── strategies/       # JWT strategy
│   ├── guards/           # JwtAuthGuard, RolesGuard
│   ├── decorators/       # CurrentUser, Roles
│   └── interfaces/       # AuthenticatedUser, JwtPayload
├── common/
│   ├── filters/          # AllExceptionsFilter
│   ├── interceptors/     # ResponseInterceptor
│   ├── middleware/       # RequestIdMiddleware
│   ├── swagger/          # SwaggerModuleRoot
│   └── types/            # ApiResponse types
├── prisma/               # Prisma module and service
├── config/               # Configuration and env validation
├── main.ts               # Application entry point
└── app.module.ts         # Root module
```

### Dependency Injection

- NestJS `@Injectable()` with runtime imports for constructor dependencies
- `import type` for interfaces and type-only references
- `import` (runtime) for classes used by DI token metadata
- Preserve `experimentalDecorators` and `emitDecoratorMetadata`

### Database (PostgreSQL + PostGIS)

- **ORM**: Prisma 7 with `@prisma/adapter-pg`
- **Only `apps/api` may access the database**
- All data access goes through PrismaService
- Migrations managed via `prisma migrate`
- Existing schema: User, Company, DriverProfile, CompanyApproval, RefreshToken

### Authentication Architecture (Phase 2E)

```
apps/api/src/auth/
├── Module: AuthModule          # JwtModule, PassportModule
├── Controller: AuthController  # HTTP endpoints
├── Service: AuthService        # Business logic, hashing, DB ops
├── Strategy: JwtStrategy       # Passport JWT verification
├── Guards:                     # Authentication + Authorization
│   ├── JwtAuthGuard            # JWT verification (401 unauthenticated)
│   └── RolesGuard              # Role checking (403 unauthorized)
├── Decorators:
│   ├── CurrentUser             # Extract user from request
│   └── Roles                   # Set role metadata for guards
└── Interfaces:
    ├── AuthenticatedUser       # id, email, role, status
    └── JwtPayload              # sub, role, status, type
```

### API Response Convention

All responses wrapped by `ResponseInterceptor` in standard envelope:

```typescript
interface ApiResponse<T> {
  success: true;
  message: string;
  data: T;
  meta: ApiMeta | null;
}
```

Error responses use `ApiErrorResponse` envelope with error codes.

## Cross-Cutting Concerns

- **Logging**: `pino` + `pino-pretty` structured logs
- **Rate limiting**: `@nestjs/throttler` configured globally
- **Security headers**: `helmet` configured globally
- **CORS**: Configurable via environment variables
- **Request correlation**: `RequestIdMiddleware` adds X-Request-ID

## Communication Pattern

```
Client Apps (driver-app, company-app, admin-web)
        │
        ▼
@cab-booking/api-client  (typed HTTP wrapper)
        │
        ▼
apps/api  (NestJS backend — single source of truth)
        │
        ▼
PostgreSQL + Prisma  (database)
```
