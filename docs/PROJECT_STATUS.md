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

**MVP is not complete.** Phases 1–3 are implemented. Operational profile,
vehicle and driver-compliance backend APIs are implemented. Admin Web now
includes a separate Super Admin browser-authentication flow and an in-progress
operations portal with live operational totals and management views. Expo
client workflows, complete platform operations/reporting and production
document storage remain incomplete. The latest portal/API changes have not
been verified with automated checks.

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

This phase delivered the Super Admin management API. The separate Admin Web
operations portal is being developed and remains incomplete.

## Implemented Modules

The implemented backend modules are health, Prisma/database access,
configuration, shared API concerns, authentication, Super Admin
management/audit logging, operational profiles, vehicles and compliance
documents. Company and driver profile APIs support owner-scoped reads and
updates. Drivers can register, update and replace vehicles; a PostgreSQL
partial unique index enforces at most one current vehicle per driver. Driver
document APIs accept PDF/JPEG/PNG uploads, validate file signatures and size,
provide owner-scoped metadata/content access, and support document replacement.
Private local document storage is development/test-only and refuses to start
in production. Super Admin APIs can inspect profiles, review vehicles and
documents, view review history, and access private document content; review
decisions and audit records are transactional.

The Prisma schema now includes operational profile, vehicle, compliance
document and review-history entities in addition to identity and admin-audit
data. It still has no transport-requirement, booking, trip, notification,
payment or platform-fee models.

Company and driver registration still start with basic identity/contact
fields; the operational profile APIs described above extend those records.

The Admin Web portal now connects to the Super Admin APIs for company and
driver lists/details and creation, company approval/rejection, vehicle and
document review, user status management, and audit-log search. It includes a
dashboard populated from API totals, recent audit activity, pending compliance
records and registrations. This administration UI is still in progress and
does not provide bookings, platform configuration, analytics or financial
reporting. Its latest changes are not yet verified.

## MVP Capability Assessment

| Capability | Status | Source-based assessment |
|---|---|---|
| Driver document upload, storage and verification workflow | Partial | Upload, signature/size validation, private development/test storage, owner access and Super Admin review APIs are implemented. Production storage and Expo submission/review experiences are not. Basic driver account verification remains a separate Phase 3 workflow. |
| Company operational profile and management | Partial | Owner-scoped profile read/update, Super Admin inspection, company approval/account actions and listing are implemented; the company Expo workflows and profile editing UI are not. |
| Driver operational profile and vehicle management | Partial | Owner-scoped profile and vehicle APIs, replacement/history, one-current-vehicle database enforcement, Super Admin vehicle review and driver management views are implemented; the Driver Expo workflows are not. |
| Travel Company requirement creation and publishing | Not implemented | No requirement/transport-request API or model exists. |
| Driver job discovery and offers/applications | Not implemented | No job discovery, offer or application workflow exists. |
| Driver selection and booking assignment | Not implemented | No booking assignment workflow exists. |
| Booking lifecycle and trip-status management | Not implemented | No booking or trip domain/API exists. |
| Notifications and real-time booking updates | Not implemented | No notification, WebSocket or real-time booking implementation exists. |
| Booking history | Not implemented | Admin audit history exists, but it is not booking history or operational reporting. |
| Operational reporting | Not implemented | Admin audit history exists, but it is not booking history or operational reporting. |
| Direct Travel Company–Driver payment records | Not implemented | No payment or transaction records/API exist. |
| Fixed platform fee per completed booking | Not implemented | No fee calculation or tracking exists. |
| Super Admin web dashboard and operations | Partial | Admin Web has browser login, protected routing, session restoration/logout, API-backed operational totals, and management views/actions for companies, drivers, vehicles, documents, users and audit logs. Booking operations, platform configuration, analytics and financial reporting are not implemented. The latest portal changes are unverified. |
| Platform analytics and financial reporting | Not implemented | No analytics or financial reporting implementation exists. |
| Security and access-control hardening | Partial | Authentication/admin controls exist; hardening across all MVP workflows remains. |
| Integration and end-to-end testing | Partial | Auth/admin API test suites exist; marketplace and full MVP workflow coverage remains. |
| Production configuration and deployment | Not verified | The source does not establish production configuration or deployment readiness. |
| Final MVP acceptance and release verification | Not complete | MVP acceptance has not been demonstrated; the MVP remains incomplete. |

## Verification Status

Historical baseline checks run before the current Admin Operations Portal and
API additions:

- Unit tests: **101 passed** across 10 suites.
- Integration tests: **45 passed, 1 failed** across 7 suites. The browser-auth
  suite passed all 6 tests. One existing admin audit-log integration assertion
  expects pagination metadata at a response path where the endpoint does not
  currently provide it. Integration tests use the guarded `cab_booking_test`
  database.
- ESLint: **passed**.
- Production build: **passed**.
- Typecheck: **passed**.
- Admin Web tests: **9 passed** across 3 suites; Admin Web lint and build
  passed.
- Prisma schema validation: **passed**. The additive operational-profile
  migration was applied to `cab_booking_test`; migration status is up to date
  there in the prior Milestone 1 verification. No migrations were run for the
  browser-auth work.

No tests, lint, typecheck, build, browser automation, Prisma validation or
migration were run for the current Admin Operations Portal changes. The
additive audit-action migration has not been applied. The historical results
above verify only the worktree as it existed when those commands were run.
They do not verify the new portal/API work or the unimplemented Expo
applications, marketplace, payment features or production readiness.

Milestone 1 test coverage includes owner-scoped profile updates, vehicle
registration/replacement and history, document validation/replacement/private
access, Super Admin review history, audit logging, role authorization and
expired/missing/invalid-state cases.

## Future Version — Out of MVP

B2C consumer ride-hailing is explicitly excluded from the current MVP. No
consumer role, consumer application, or B2C ride-hailing workflow should be
added to the MVP roadmap.
