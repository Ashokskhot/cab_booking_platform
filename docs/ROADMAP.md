# Roadmap — B2B Cab Booking Platform MVP

## Product Boundary

The MVP is a B2B vehicle outsourcing and corporate transportation marketplace
for exactly three roles: SUPER_ADMIN, TRAVEL_COMPANY and DRIVER. The Super
Admin uses a React web application. Travel Company users primarily use the
Expo mobile application, and Drivers use the Expo mobile application.

Travel Companies and Drivers transact directly. Every booking has exactly one
assigned driver and one vehicle. The platform charges a fixed fee per
completed job. B2C consumer ride-hailing is not part of this MVP.

## Status Summary

- **Completed:** Phases 1, 2 and 3.
- **In progress:** Operational Profiles and Driver Compliance backend APIs are
  implemented and previously verified; Expo client workflows and production
  document storage remain. An API-backed Admin Web operations portal and
  supporting company/user APIs have been implemented but are not yet verified.
- **Current development focus:** Review and verify the current portal/API
  changes, complete the remaining profile/compliance client and storage work,
  then build the dependent marketplace workflows. Booking, notification and
  payment modules are not implemented.
- **MVP status:** Incomplete. Do not mark the MVP complete until every required
  capability below is implemented and verified.

## Completed Phases

### Phase 1 — Project Foundation ✅

**Status:** Completed

- pnpm/Turborepo monorepo and workspace foundation.
- NestJS API and application/package workspace structure.
- PostgreSQL/Prisma database foundation and PostGIS support in the database
  environment.

The mobile, web and shared-package workspaces remain scaffolds; their
application functionality is not delivered by this phase.

### Phase 2 — Identity and Authentication ✅

**Status:** Completed

- Identity schema for users, companies, driver profiles, company approval
  history and refresh tokens.
- Company and driver registration.
- Login, JWT access tokens, refresh-token rotation, logout and current-user
  endpoint.
- Role-based authentication and authorization for the three MVP roles, with
  account-status validation.
- Argon2id password hashing.

### Phase 3 — Super Admin Management and Audit Logging ✅

**Status:** Completed

- Super Admin bootstrap seed.
- Company approval/rejection and basic driver verification/rejection.
- User suspension/reactivation and account-status transition checks.
- Audit logging in the same Prisma transaction as status updates.
- Self-suspension and Super Admin suspension prevention.
- Paginated audit-log endpoint.

This phase delivers the Super Admin management API, not the Super Admin web
dashboard.

## Remaining MVP Milestones

Milestone statuses below reflect the implementation boundary and remaining
work. Their grouping follows product dependencies; there are no estimates or
delivery dates.

### Operational Profiles and Driver Compliance — In Progress

Backend implementation is present for:

- Owner-scoped company and driver profile read/update APIs, plus Super Admin
  profile inspection.
- Driver vehicle registration, update, replacement and history APIs. The
  database enforces at most one current vehicle per driver; Super Admin can
  review vehicles with reasons and retained review history.
- Driver document upload with PDF/JPEG/PNG signature checks and a 10 MiB
  limit, owner-scoped metadata/private-content access, replacement history,
  and Super Admin listing, private-content access and approve/reject review.
  Review decisions are recorded with audit logs in the same transaction.

The current file-storage adapter is private local storage for development and
tests only; it intentionally prevents production startup. A production
private-storage provider and the corresponding Travel Company/Driver Expo
workflows have not been implemented. Basic driver account verification from
Phase 3 remains distinct from document and vehicle reviews.

**Depends on:** Phase 2 identity and Phase 3 governance APIs.
**Remaining before completion:** Driver App Expo feature modules (Milestones 2–4 foundation, UI kit, and authentication complete; profile, vehicle, documents, and onboarding remaining), Travel Company Expo workflows, and production private document storage.
**Test coverage:** Backend unit and integration coverage is present for
profile ownership, vehicle lifecycle/replacement, compliance upload and private
access, and Super Admin vehicle/document reviews. This does not complete the
remaining client/storage work or the later marketplace milestones.

### Transport Marketplace and Booking Lifecycle — Planned

- Travel Company transport requirement creation and publishing.
- Driver discovery of suitable requirements and offer/application workflow.
- Travel Company review and selection of a driver.
- Assignment of one driver and one vehicle to each booking.
- Booking lifecycle and trip-status updates through completion.

**Depends on:** Operational profiles and driver/vehicle information.

### Booking Operations, Notifications and History — Planned

- Notifications and real-time booking updates for relevant company and driver
  actions.
- Booking history for Travel Companies, showing their company's bookings, and for Drivers, showing their assigned bookings.

**Depends on:** The booking lifecycle and its persisted status/event data.

### Direct Transaction Records and Platform Fees — Planned

- Record payment/transaction information for direct Travel Company–Driver
  transactions; the platform is not the transacting party.
- Calculate and track the fixed platform fee for each completed booking.
- Make transaction and fee records available for operational review.

The source does not establish a fee amount, a payment method, or an implemented
settlement process; those must not be inferred from this roadmap.

**Depends on:** Completed booking records and an agreed fee value/rule.

### Super Admin Operations and Reporting — In Progress

- Complete the React web operations portal for the Super Admin. Current
  implementation includes dashboard totals and recent activity; company and
  driver listing/details and account creation; company approval/rejection;
  vehicle and document reviews; user suspension/reactivation; and searchable
  audit logs.
- Add operational management for bookings and transactions, including
  platform-fee monitoring and platform configuration.
- Add platform-wide operational reports for bookings and trips.
- Add financial reports for transactions, platform fees and financial
  summaries.
- Complete integration with future booking/payment APIs.

The current portal/API additions have not been verified by tests, lint,
typechecking or builds. A new additive migration for admin-created account
audit actions exists but has not been applied.

The dashboard's visual shell and current administration views can be completed
alongside backend development. Each future operational/financial dashboard
capability depends on its relevant booking, reporting or transaction API.

### MVP Hardening and Release Readiness — Planned

#### Security and Access-Control Hardening

Complete security and access-control validation across all MVP workflows.

#### Integration and End-to-End Testing

Add and complete integration and end-to-end coverage for the marketplace,
notifications, transactions, fees and admin operations.

#### Production Configuration and Deployment

Establish production configuration, deployment and operational readiness.

#### Final MVP Acceptance and Release Verification

Verify the full MVP against its acceptance criteria before declaring it
complete or releasing it.

**Depends on:** All required MVP capabilities above.

## Future Version — Out of MVP

### B2C Consumer Ride-Hailing

Consumer ride-hailing, consumer-facing accounts and consumer mobile journeys
belong to a future product version. They are explicitly excluded from the
current MVP and should not be developed as part of these milestones.
