# Project Status — Cab Booking Platform

## MVP Product Scope

The MVP is a B2B vehicle outsourcing and corporate transportation marketplace
with exactly three roles:

- **SUPER_ADMIN** — platform operations and governance, using the React web app.
- **TRAVEL_COMPANY** — creates transportation demand and manages bookings,
  primarily using the Expo mobile app.
- **DRIVER** — supplies vehicles and manages assigned jobs, using the Expo
  mobile app.

Each booking must have one assigned driver and one vehicle. Travel Companies
and Drivers transact directly; the platform charges a fixed fee per completed
job. B2C consumer ride-hailing is excluded from this MVP and reserved for a
future product version.

## Overall Status

**MVP is not complete.** Phases 1–3 are implemented. The current development
focus is the next planned milestone: operational company and driver profiles,
driver vehicle information, and driver document upload and verification.
There is no source evidence that this milestone is currently in progress.

## Completed Phases

### Phase 1 — Project Foundation ✅

- pnpm/Turborepo monorepo and workspace foundation.
- NestJS API and application/package workspace structure.
- PostgreSQL/Prisma infrastructure foundation, with PostGIS support documented
  for the database environment.

The mobile, web and shared-package workspaces are scaffolds; they are not
implemented client applications.

### Phase 2 — Identity and Authentication ✅

- Identity schema for users, companies, driver profiles, company approval
  history and refresh tokens.
- Company and driver registration, login, JWT access tokens, refresh-token
  rotation, logout and current-user endpoint.
- Role-based authentication/authorization for SUPER_ADMIN, TRAVEL_COMPANY and
  DRIVER, with account-status checks.
- Argon2id password hashing.

### Phase 3 — Super Admin Management and Audit Logging ✅

- Super Admin bootstrap seed.
- Company approval/rejection and basic driver verification/rejection.
- User suspension/reactivation, with role and account-status transition checks.
- Status changes and audit records written in the same Prisma transaction.
- Self-suspension and Super Admin suspension prevention.
- Paginated audit-log API.

This is the Super Admin management API only. It is not the complete Super Admin
web dashboard or operational management experience.

## Implemented Modules

The implemented backend modules are health, Prisma/database access,
configuration, shared API concerns, authentication and Super Admin
management/audit logging. The current Prisma schema contains identity and
admin-audit entities only; it has no booking, vehicle, document, payment or
platform-fee models.

Company registration stores a basic name, registration number, phone and
address. Driver registration stores a basic name and phone. These records do
not constitute operational profile-management workflows.

## MVP Capability Assessment

| Capability | Status | Source-based assessment |
|---|---|---|
| Driver document upload, storage and verification workflow | Not implemented | Basic driver verification exists; there are no document records, upload APIs or storage workflows. |
| Company operational profile and management | Partial | Registration captures basic company fields; profile editing and operational management are absent. |
| Driver operational profile and vehicle management | Partial | Basic driver name/phone profile exists; operational profile and vehicle management are absent. |
| Travel Company requirement creation and publishing | Not implemented | No requirement/transport-request API or model exists. |
| Driver job discovery and offers/applications | Not implemented | No job discovery, offer or application workflow exists. |
| Driver selection and booking assignment | Not implemented | No booking assignment workflow exists. |
| Booking lifecycle and trip-status management | Not implemented | No booking or trip domain/API exists. |
| Notifications and real-time booking updates | Not implemented | No notification, WebSocket or real-time booking implementation exists. |
| Booking history | Not implemented | Admin audit history exists, but it is not booking history or operational reporting. |
| Operational reporting | Not implemented | Admin audit history exists, but it is not booking history or operational reporting. |
| Direct Travel Company–Driver payment records | Not implemented | No payment or transaction records/API exist. |
| Fixed platform fee per completed booking | Not implemented | No fee calculation or tracking exists. |
| Super Admin web dashboard and operations | Not implemented | Basic Super Admin API operations exist; `apps/admin-web` is not scaffolded beyond its package manifest. |
| Platform analytics and financial reporting | Not implemented | No analytics or financial reporting implementation exists. |
| Security and access-control hardening | Partial | Authentication/admin controls exist; hardening across all MVP workflows remains. |
| Integration and end-to-end testing | Partial | Auth/admin API test suites exist; marketplace and full MVP workflow coverage remains. |
| Production configuration and deployment | Not verified | The source does not establish production configuration or deployment readiness. |
| Final MVP acceptance and release verification | Not complete | MVP acceptance has not been demonstrated; the MVP remains incomplete. |

## Verification Status

Latest API checks run against the current worktree:

- Unit tests: **47 passed** across 4 suites.
- Integration tests: **20 passed** across 2 suites; the test harness enforces
  the `cab_booking_test` database.
- ESLint: **passed**.
- Production build: **passed**.
- Typecheck: **not verified**; the command did not finish and was terminated
  after more than six minutes without reporting a result.

These results verify the current API test/check suites, not the unimplemented
MVP workflows or full production readiness.

## Future Version — Out of MVP

B2C consumer ride-hailing is explicitly excluded from the current MVP. No
consumer role, consumer application, or B2C ride-hailing workflow should be
added to the MVP roadmap.
