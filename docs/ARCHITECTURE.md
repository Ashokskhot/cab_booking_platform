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
PostgreSQL access; clients communicate with it over HTTP. The repository has
workspace placeholders for all three clients and shared packages, but those
client applications, shared contracts and API client are not implemented yet.

```text
cab-booking-platform/
├── apps/
│   ├── api/              # NestJS modular monolith — implemented foundation
│   ├── driver-app/       # React Native + Expo — package scaffold only
│   ├── company-app/      # React Native + Expo — package scaffold only
│   └── admin-web/        # React + Vite — package scaffold only
├── packages/
│   ├── shared-types/     # Package placeholder; no implemented contracts
│   ├── validation/       # Package placeholder; no implemented schemas
│   ├── config/           # Package placeholder
│   └── api-client/       # Package placeholder; no implemented client
├── docs/
└── pnpm-workspace.yaml
```

The intended dependency direction is clients → shared API client/contracts →
NestJS API over HTTP. Only the API may access the database. At present, the
client and package directories contain package manifests but no application or
shared source.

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
| Authentication and identity | Implemented for the three roles |
| Super Admin governance API | Implemented for company decisions, driver decisions, user status and audit-log retrieval |
| Company/driver operational profile management | Not implemented |
| Driver documents and vehicles | Not implemented |
| Transport requirements, discovery, offers and bookings | Not implemented |
| Booking trip lifecycle, notifications and history | Not implemented |
| Direct payment records and fixed platform fees | Not implemented |
| Platform analytics and financial reporting | Not implemented |

### Implemented Identity and Governance Data

The Prisma schema currently contains:

- `User`, `Company`, `DriverProfile`, `CompanyApproval`, `RefreshToken` and
  `AdminAuditLog`.
- `UserRole`: `SUPER_ADMIN`, `TRAVEL_COMPANY`, `DRIVER`.
- Account-status and admin-audit enums.

Company registration captures basic company identity/contact fields; driver
registration captures a name and phone number. Basic driver verification and
company approval do not include document upload or document management.

There are no booking, transport requirement, vehicle, uploaded-document,
notification, payment, fee, analytics or platform-configuration models in the
current Prisma schema.

## Authentication and Authorization

The API supports company/driver registration, login, refresh, logout and the
current-user endpoint. `JwtAuthGuard` validates authenticated requests and
`RolesGuard` restricts Super Admin management routes. Account status is
validated so pending/rejected/suspended accounts cannot use protected
operations as active users.

The Super Admin API currently supports company approve/reject, driver
verify/reject, user suspend/reactivate and paginated audit-log retrieval.
Approval/rejection is implemented. The web application that will expose this
API to the Super Admin is not implemented.

## Database and Data Ownership

- PostgreSQL/Prisma is the API's persistence layer.
- Database access is through `PrismaService` in `apps/api`.
- Schema changes are managed through Prisma migrations.
- Current persistent business data is limited to identity, approvals, refresh
  tokens and admin audit records.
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
