# Roadmap — Cab Booking Platform

## Version 1.0.0

### Phase 1 — Monorepo Foundation ✅
- **Status**: Completed
- **Delivered**: 
  - pnpm workspace + Turborepo configuration
  - NestJS 12 backend scaffold (`apps/api`)
  - Shared packages: shared-types, validation, config, api-client
  - TypeScript strict mode with NodeNext resolution
  - ESLint + Prettier configuration
  - Root README and project documentation
  - `.clinerules/` project rules for AI agent
  - PostgreSQL + Prisma 7 setup with identity schema
- **Dependencies**: None

### Phase 2D — Identity Database Schema ✅
- **Status**: Completed
- **Delivered**: 
  - Finalized Prisma schema with enums and models
  - Applied migrations to PostgreSQL + PostGIS
  - Identity models: User, Company, DriverProfile, CompanyApproval, RefreshToken
  - UserRole enum: SUPER_ADMIN, TRAVEL_COMPANY, DRIVER
  - UserStatus enum: PENDING_APPROVAL, PENDING_VERIFICATION, ACTIVE, REJECTED, SUSPENDED
- **Dependencies**: Phase 1

### Phase 2E — Authentication Implementation 🔄
- **Status**: In Progress
- **Current Sprint**: Authentication foundation
- **Delivered**:
  - Registration endpoints (company + driver) with Argon2id hashing
  - Login with JWT access tokens and refresh token rotation
  - JWT strategy with Passport + type validation
  - Authentication guard (JwtAuthGuard) and roles guard (RolesGuard)
  - Decorators: CurrentUser, Roles
  - Role-based authorization with status checking
  - Refresh token management with atomic rotation
  - Logout endpoint revoking refresh tokens
  - Current user endpoint (/me)
  - Environment variables: JWT_ACCESS_SECRET, JWT_ACCESS_EXPIRES_IN, JWT_REFRESH_EXPIRES_IN_DAYS
  - Swagger authentication documentation
- **Remaining**: 
  - Typecheck fixes for ESM import extensions (.js)
  - Unit tests for auth service and controller
  - Lint verification across all new files
- **Dependencies**: Phase 2D

### Phase 3 — Company Approval Workflow 📋
- **Status**: Planned
- **Description**: Super admin approval/rejection of travel companies and driver verification
- **Dependencies**: Phase 2E (auth foundation)

### Phase 4 — Driver Document Upload & Verification 📄
- **Status**: Planned
- **Description**: Document upload, verification workflow for driver profiles
- **Dependencies**: Phase 2E

### Phase 5 — B2C Consumer Authentication 🛒
- **Status**: Out of MVP scope
- **Description**: Consumer-facing authentication (outside current B2B scope)
- **Dependencies**: None (separate from B2B marketplace)

### Phase 6 — Full User Management 👥
- **Status**: Planned
- **Description**: Profile management, password reset, email verification
- **Dependencies**: Phase 2E

### Phase 7 — Admin Console & Dashboard 📊
- **Status**: Planned
- **Description**: React admin panel for managing companies, drivers, bookings
- **Dependencies**: Phase 2E (auth for admin access)

## Version 2.0.0 (Future)

### B2C Ride-Hailing Expansion
- **Status**: Not scheduled
- **Description**: Extending marketplace to individual consumers
- **Dependencies**: Requires separate product decision

## Version 3.0.0 (Future)

### Multi-City & Multi-Regional Support
- **Status**: Not scheduled
- **Description**: Geographic expansion with PostGIS location features
- **Dependencies**: Phase 2E foundation, PostGIS expertise
