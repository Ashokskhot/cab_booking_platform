# Architecture Decisions — Cab Booking Platform

## ADR-001: Modular Monolith Over Microservices
- **Date**: 2023-01-01 (Phase 1)
- **Context**: Need to select application architecture for the B2B cab booking marketplace.
- **Decision**: Use a modular monolith architecture with a single NestJS backend (`apps/api`) that owns the domain and database. All client applications (driver-app, company-app, admin-web) communicate through a shared typed API client (`@cab-booking/api-client`) over HTTP.
- **Reasoning**:
  - Simplifies data consistency — single database, no distributed data issues.
  - Reduces operational overhead — no need to manage multiple services, brokers, or deployments.
  - Meets B2B marketplace requirements where all functionality is within organizational scope.
  - Aligns with team capabilities — NestJS monolith is easier to maintain than microservices.
- **Alternatives considered**:
  - Microservices with separate data stores — overkill for B2B marketplace, adds complexity.
  - Serverless functions — would complicate authentication state and session management.
- **Consequences**: 
  - All apps share the same database connection model.
  - Package dependency graph must stay acyclic.
  - Only `apps/api` accesses the database directly.

## ADR-002: Native ESM with .js Extensions
- **Date**: 2024-12-04
- **Context**: NestJS 12 setup with TypeScript strict mode and NodeNext module resolution.
- **Decision**: Use native ESM (`"type": "module"`) with `.js` extensions for all relative TypeScript imports.
- **Reasoning**:
  - Preserves native ESM configuration as required by project standards.
  - Consistent with existing codebase — all imports in `apps/api/src/` use `.js` extensions.
  - Avoids module resolution conflicts with `moduleResolution: NodeNext`.
- **Alternatives considered**:
  - CommonJS — contradicts native ESM configuration.
  - TypeScript path aliases without extensions — causes resolution issues with NodeNext.
- **Consequences**: 
  - All new relative imports must include `.js` extension (e.g., `import { X } from './foo.js'`).
  - Package imports (e.g., `@nestjs/common`) do NOT use `.js` extension.
  - Type-only imports use `import type` with `.js` extension when from local files.

## ADR-003: PostgreSQL + Prisma 7 as Data Layer
- **Date**: 2024-12-04
- **Context**: Need to select ORM and database configuration for the backend.
- **Decision**: Use PostgreSQL with Prisma 7 and `@prisma/adapter-pg`. Existing schema includes identity models (User, Company, DriverProfile, etc.).
- **Reasoning**:
  - Prisma provides type-safe database access with excellent DX.
  - PostgreSQL is reliable and supports the required features (JSON, UUID, PostGIS).
  - Existing migrations and schema are already finalized and applied.
  - `@prisma/adapter-pg` is the official Prisma PostgreSQL adapter.
- **Alternatives considered**:
  - TypeORM — considered but not currently in use; would require migration of existing schema.
  - Direct SQL — would lose type safety and Prisma migration benefits.
- **Consequences**: 
  - All data access goes through PrismaClient.
  - Schema changes require new migrations.
  - Existing models cannot be removed without migration history.

## ADR-004: Argon2id for Password Hashing
- **Date**: 2024-12-04
- **Context**: Authentication implementation requiring password storage.
- **Decision**: Use Argon2id (`argon2` npm package) for all password hashing and verification.
- **Reasoning**:
  - Argon2id is the recommended password hashing function (memory-hard, resistant to GPU attacks).
  - No need to manage bcrypt salads or co-stones.
  - Consistent with modern security best practices.
- **Alternatives considered**:
  - bcrypt — still secure but Argon2id is preferred in new implementations.
  - scrypt — secure but less common and harder to configure.
- **Consequences**: 
  - New dependency: `argon2` package.
  - All password comparisons use `argon2.verify()`.
  - All password hashing uses `argon2.hash()`.

## ADR-005: JWT Access Tokens with Refresh Token Rotation
- **Date**: 2024-12-04
- **Context**: Authentication token management for user sessions.
- **Decision**: Use short-lived JWT access tokens (configurable via `JWT_ACCESS_EXPIRES_IN`) with refresh token rotation using the `RefreshToken` Prisma model.
- **Reasoning**:
  - Access tokens are short-lived for security (default 15 minutes).
  - Refresh tokens stored hashed in database, rotated on each use.
  - Supports session revocation and logout.
  - Enables token revocation on reuse detection.
- **Alternatives considered**:
  - Long-lived access tokens only — reduces security, no refresh mechanism.
  - Stateless refresh tokens (opaque) — would require separate storage; using DB model is simpler.
- **Consequences**: 
  - Refresh token hash stored in `RefreshToken.tokenHash`.
  - Each refresh revokes old token and creates new one.
  - Token reuse detection revokes all active tokens for user.

## ADR-006: Role-Based Authorization Separate from Authentication
- **Date**: 2024-12-04
- **Context**: Need to implement authorization in the NestJS backend.
- **Decision**: Implement `JwtAuthGuard` (authentication) and `RolesGuard` (authorization) as separate concerns. Role checks use `@Roles()` decorator and `RolesGuard`.
- **Reasoning**:
  - Keeps authentication (JWT verification) separate from authorization (role checking).
  - Unauthenticated requests return 401; authorized-but-wrong-role returns 403.
  - Role information comes from verified JWT, not from request body/query.
  - Supports the three defined roles: SUPER_ADMIN, TRAVEL_COMPANY, DRIVER.
- **Alternatives considered**:
  - Single guard handling both auth + authz — conflates concerns.
  - Resource-based permissions — more complex, not required for Phase 2E.
- **Consequences**: 
  - `@Roles('SUPER_ADMIN')` decorator + `RolesGuard` for role requirements.
  - `JwtAuthGuard` for authentication middleware.
  - Role checks based on JWT payload, not trusted from client.

## ADR-007: Documentation as First-Class Deliverable
- **Date**: 2024-12-04
- **Context**: Need to establish documentation workflow for the monorepo.
- **Decision**: Documentation is a mandatory deliverable for every development phase, tracked in `.clinerules/05-documentation.md`. Key docs include PROJECT_STATUS.md, ARCHITECTURE.md, ARCHITECTURE_DECISIONS.md, DEVELOPMENT_LOG.md, and ROADMAP.md.
- **Reasoning**:
  - Prevents documentation drift — docs stay aligned with implementation.
  - Enables new team members to understand the project quickly.
  - Supports audit and compliance requirements.
  - Makes it clear what is completed vs. in-progress vs. planned.
- **Alternatives considered**:
  - Documentation only at phase end — leads to outdated docs during development.
  - Optional documentation — results in missing or inconsistent docs.
- **Consequences**: 
  - Before implementation: read .clinerules, architecture docs.
  - During implementation: update relevant docs as decisions are made.
  - After implementation: update PROJECT_STATUS, DEVELOPMENT_LOG, README, ROADMAP.
  - Tasks reported incomplete without documentation updates.
