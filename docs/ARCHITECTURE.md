# Architecture — B2B Cab Booking Platform

## Product and Application Boundary

The MVP is a B2B vehicle outsourcing and corporate transportation marketplace
with exactly three primary roles:

| Role | Product responsibility | Intended application |
|---|---|---|
| `SUPER_ADMIN` | Platform governance and operations | React web application |
| `TRAVEL_COMPANY` | Corporate transportation demand and bookings | React Native + Expo mobile application; primary company channel |
| `DRIVER` | Vehicle supply and assigned jobs | React Native + Expo mobile application |

Travel Companies and Drivers transact directly. A booking has one assigned
driver and one vehicle. The platform charges a fixed fee per completed job.
B2C consumer ride-hailing is explicitly outside the MVP and belongs to a future
product version.

## Architecture Style

The backend is a **modular NestJS monolith**. It owns domain logic and
PostgreSQL access; clients communicate with it over HTTP. Admin Web contains
browser authentication and an in-progress Super Admin operations portal. The
Expo applications and most shared packages remain scaffolds.

```text
cab-booking-platform/
├── apps/
│   ├── api/              # NestJS modular monolith — identity, admin, profiles, vehicles, compliance
│   ├── driver-app/       # React Native + Expo — package scaffold only
│   ├── company-app/      # React Native + Expo — package scaffold only
│   └── admin-web/        # React + Vite — Super Admin auth and operations portal
├── packages/
│   ├── shared-types/     # Package placeholder; no implemented contracts
│   ├── validation/       # Package placeholder; no implemented schemas
│   ├── config/           # Package placeholder
│   ├── api-client/       # Package placeholder; no implemented client
│   └── design-tokens/    # Shared framework-independent values and themes
├── docs/
└── pnpm-workspace.yaml
```

The intended dependency direction is clients → shared API client/contracts →
NestJS API over HTTP. Admin Web also consumes `@cab-booking/design-tokens` for
shared visual values; design tokens do not depend on application frameworks.
Only the API may access the database. The shared-types, validation, config,
and api-client packages remain placeholders.

## Backend — `apps/api`

- **Framework:** NestJS 12 and TypeScript using native ESM.
- **Architecture:** Modular monolith with dependency-injected feature modules.
- **Database:** PostgreSQL via Prisma 7 and `@prisma/adapter-pg`.
- **Spatial database support:** PostGIS is part of the documented database
  environment and health-check concerns. The current schema has no
  marketplace/geospatial models.
- **Validation:** NestJS DTOs with `class-validator` and `class-transformer`.
- **Authentication:** JWT access tokens and refresh-token rotation.
- **Password storage:** Argon2id hashes.
- **API documentation:** Swagger/OpenAPI setup.
- **Other cross-cutting infrastructure:** Configuration/environment validation,
  request IDs, structured logging, response interceptor, exception filter,
  and Helmet security headers.

### Current API Modules

| Module/area | Status |
|---|---|
| Health and database connectivity | Implemented |
| Prisma database service | Implemented |
| Configuration and common API concerns | Implemented |
| Authentication and identity | Mobile authentication for the three roles; separate browser session for active Super Admin |
| Super Admin governance API | Implemented for company/driver decisions, user status, audit logs, searchable company/user lists and account creation |
| Company/driver operational profile APIs | Implemented for owner-scoped read/update; Super Admin profile inspection API |
| Driver vehicles | Implemented for registration, update, replacement/history, and Super Admin review |
| Driver compliance documents | Implemented for upload, private owner access and Super Admin review; local storage is development/test-only |
| Transport requirements, discovery, offers and bookings | Not implemented |
| Booking trip lifecycle, notifications and history | Not implemented |
| Direct payment records and fixed platform fees | Not implemented |
| Platform analytics and financial reporting | Not implemented |

### Implemented Identity, Governance and Operational Data

The Prisma schema currently contains:

- `User`, `Company`, `DriverProfile`, `DriverVerificationHistory`,
  `CompanyApproval`, `RefreshToken`, `AdminAuditLog`, `Vehicle`,
  `VehicleReviewHistory`, `ComplianceDocument` and `ComplianceDocumentReview`.
- `UserRole`: `SUPER_ADMIN`, `TRAVEL_COMPANY`, `DRIVER`.
- Account-status, driver-onboarding, admin-audit, vehicle and compliance-review enums.

Company and driver profiles include operational fields managed through
role-scoped APIs. Drivers can manage one current vehicle plus its replacement
history; a partial unique database index enforces the one-current-vehicle
invariant. Compliance documents are stored outside the database; Prisma holds
private storage keys and metadata, not document bytes. Super Admin review
history is persisted and review decisions are coupled to audit records.

There are no transport-requirement, booking, notification, payment, fee,
analytics or platform-configuration models in the current Prisma schema.
Company/driver Expo workflows and Super Admin booking/financial operations
remain unimplemented.

## Authentication and Authorization

The API supports company/driver registration, login, refresh, logout and the
current-user endpoint. `JwtAuthGuard` validates authenticated requests and
enforces default-deny `ACTIVE` account status unless an endpoint explicitly
opts into `@AllowOnboarding()` (for `PENDING_VERIFICATION` or `REJECTED` drivers
completing or resubmitting onboarding), while `RolesGuard` restricts
role-scoped routes. `SUSPENDED` accounts, non-`ACTIVE` companies, and
non-`ACTIVE` admins remain blocked at authentication.

The Super Admin API supports company approve/reject, basic driver
verify/reject, user suspend/reactivate, paginated audit-log retrieval,
operational profile inspection, vehicle/document listing and review, review
history, and private document downloads. Admin Web provides browser login,
protected routing, session restoration/logout, an operational dashboard and
management pages for companies, drivers, vehicles, compliance documents,
users and audit logs. Company/driver creation, approval/rejection,
suspension/reactivation, search/filtering and review-history displays are
integrated with current Super Admin APIs. This is an in-progress operations
portal, not complete platform management: booking operations, platform
configuration, analytics and financial reporting are not implemented. The
current portal changes have not yet been verified by the project's automated
checks.

### Browser Authentication for Admin Web

The existing mobile authentication endpoints retain their JSON refresh-token
contract. Admin Web uses separate `POST /api/v1/auth/web/login`,
`POST /api/v1/auth/web/refresh` and `POST /api/v1/auth/web/logout` endpoints.
These endpoints authenticate only an active `SUPER_ADMIN`; login and refresh
return a short-lived access token in the response envelope and keep the
rotating refresh token in an HttpOnly cookie. Logout revokes only the supplied
browser refresh token. `GET /api/v1/auth/me` remains the current-user endpoint.

The refresh cookie is named `admin_web_refresh`, scoped to
`/api/v1/auth/web`, has `SameSite=Lax`, and is `Secure` in production. Browser
auth requests require an exact configured `Origin` and
`X-Requested-With: XMLHttpRequest`; credentialed CORS uses the same explicit
allowlist, never a wildcard. Admin Web keeps access tokens in memory only and
sends cookies with credentialed Axios requests.

Set API `CORS_ORIGIN` to a comma-separated list of exact frontend origins (for
local development, `http://localhost:5173`). Set Admin Web
`VITE_API_BASE_URL` (for example, `http://localhost:3000/api/v1`). Copy the
relevant `.env.example` files for local overrides; do not commit local
environment files or secrets. Production must use HTTPS origins so the secure
refresh cookie is sent.

## Database and Data Ownership

- PostgreSQL/Prisma is the API's persistence layer.
- Database access is through `PrismaService` in `apps/api`.
- Schema changes are managed through Prisma migrations.
- The additive migration `20261206180000_add_admin_registration_audit_actions`
  adds audit actions for Super Admin-created company and driver accounts. It
  has been created but not applied.
- Persistent data includes identity, approvals, refresh tokens, admin audit
  records, operational profiles, vehicles, compliance-document metadata and
  review history.
- Document bytes use a private local adapter for development/test only. It
  rejects production startup; a production private-storage provider is not
  implemented.
- Direct Travel Company–Driver transactions, booking assignment and the
  per-completed-job platform fee are product rules for future MVP modules, not
  current database behavior.

## Background and Real-Time Infrastructure

Redis, BullMQ and Socket.IO/WebSocket behavior are **not implemented**: there
are no dependencies, configuration or modules for them in the current
workspaces. Project standards reference Redis/BullMQ and Socket.IO for future
requirements. Their eventual use for asynchronous jobs or live booking updates
must be treated as planned work, not as current runtime architecture.

## Error and Response Conventions

Successful API responses use the shared response interceptor envelope:

```typescript
interface ApiResponse<T> {
  success: true;
  message: string;
  data: T;
  meta: ApiMeta | null;
}
```

Errors use the API error response envelope and global exception filter.

## Implementation Boundary

The current codebase is the identity/authentication and basic Super Admin
governance foundation, not a functioning booking marketplace. Planned
marketplace and operations modules must remain within the NestJS monolith and
serve the three MVP roles. B2C consumer workflows are not part of this
architecture's current MVP scope.
