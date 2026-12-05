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
- **In progress:** No remaining MVP milestone is evidenced as currently in
  progress.
- **Next planned focus:** Operational company/driver profiles, driver vehicle
  information, and driver document upload and verification.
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

All milestones below are **planned**, not implemented. Their grouping follows
the current product dependencies; there are no estimates or delivery dates.

### Operational Profiles and Driver Compliance — Planned

Build on the existing identity and registration records:

- Company operational profile and management workflows.
- Driver operational profile and vehicle information/management.
- Driver document upload, storage and Super Admin review/verification
  workflow.

**Depends on:** Phase 2 identity and Phase 3 governance APIs.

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

### Super Admin Operations and Reporting — Planned

- Build the React web dashboard for the Super Admin.
- Provide operational management for companies, drivers, bookings and
  transactions, including platform-fee monitoring and platform configuration.
- Add platform-wide operational reports for bookings and trips.
- Add financial reports for transactions, platform fees and financial
  summaries.
- Integrate the dashboard with the implemented governance API and future
  booking/payment APIs.

The existing company/driver decision, user-status and audit-log API is the
backend foundation only; it is not the dashboard or the broader operational
management experience.

The dashboard's visual shell and other foundation work may proceed alongside
backend development. Each operational dashboard capability depends on its
relevant company, driver, booking, reporting or transaction API being
implemented.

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
