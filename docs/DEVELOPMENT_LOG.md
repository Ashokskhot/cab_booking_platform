# Development Log — Cab Booking Platform

This log records completed implementation supported by the repository. It does
not assign unverified dates or claim planned marketplace functionality as
delivered.

## Phase 1 — Project Foundation (Completed)

- Established the pnpm workspace and Turborepo monorepo.
- Added the NestJS API workspace and application/package workspace scaffolds.
- Added shared configuration, TypeScript, lint and task-pipeline foundations.
- Added PostgreSQL/Prisma setup and database documentation, including the
  PostGIS environment.

The mobile, web and shared-package workspaces are not completed applications or
contracts; they remain scaffolds.

## Phase 2 — Identity and Authentication (Completed)

- Added the identity schema and migrations for `User`, `Company`,
  `DriverProfile`, `CompanyApproval` and `RefreshToken`, with the three roles
  and account-status states.
- Implemented company and driver registration with Argon2id password hashing.
- Implemented login, JWT access tokens, hashed refresh-token storage and token
  rotation, logout and the current-user endpoint.
- Implemented JWT authentication and role-based authorization with account
  status validation.
- Added API configuration/validation and Swagger setup.
- Added unit and integration test coverage for identity/authentication flows.

## Phase 3 — Super Admin Management and Audit Logging (Completed)

- Added an idempotent Super Admin bootstrap seed that reads credentials from
  environment variables, hashes the password with Argon2id and refuses to
  promote an existing non-admin account.
- Implemented company approval/rejection and basic driver verification/
  rejection.
- Implemented user suspension/reactivation with role and status transition
  validation, including protection against self-suspension and suspending a
  Super Admin.
- Added admin audit-log models and records. Company/driver/user status changes
  and their audit records are written in Prisma transactions.
- Added a Super Admin-only, paginated audit-log API and documented admin
  endpoints.

Driver verification is a basic account-verification workflow. This phase did
not add driver document upload, document storage or document review workflows.
The delivered admin endpoints are not a Super Admin web dashboard or complete
operations console.

## Operational Profiles and Driver Compliance (In Progress)

- Added operational company and driver profile fields with owner-scoped
  read/update APIs; Super Admin can inspect company and driver profiles.
- Added vehicle registration, update, replacement and history APIs. A
  PostgreSQL partial unique index enforces at most one current vehicle per
  driver. Super Admin vehicle reviews retain decisions and reasons and create
  audit records transactionally.
- Added driver and vehicle document upload APIs with PDF/JPEG/PNG signature
  validation and a 10 MiB limit, private owner-scoped content access,
  replacement tracking and Super Admin document review/history.
- Added a private local storage adapter for development/test use. It refuses
  production startup; no production storage provider or Expo profile,
  vehicle, upload or review screens are implemented.
- Added an additive Prisma migration for the operational profile, vehicle,
  document and review-history data. It has been applied only to the guarded
  `cab_booking_test` database.
- Added module-specific unit coverage for profiles, vehicles, compliance
  documents, local private storage and Super Admin compliance management.
- Added module-specific integration coverage for profile ownership/roles,
  vehicle ownership/replacement/review, private document access/replacement,
  and Super Admin review negatives.
- Corrected local document storage so missing files consistently map to
  `NotFoundException` regardless of runtime error object behavior.

## Verification Recorded

The Milestone 1 API checks recorded before browser authentication were:

- Unit tests: 90 passed across 9 suites.
- Integration tests: 40 passed across 6 suites. The integration harness blocks
  any database other than `cab_booking_test`.
- ESLint: passed.
- Production build: passed.
- Typecheck: passed.
- Prisma schema validation: passed; the test database migration status is
  up to date.

The test totals cover current API auth, admin, profile, vehicle and compliance
behavior. They do not represent tests for the unimplemented marketplace,
payments, notifications, mobile apps, web dashboard or production deployment.

## Admin Web Browser Authentication (Implemented Foundation)

- Added separate Super Admin web login, refresh and logout endpoints while
  preserving the mobile token response contract. Browser refresh tokens are
  delivered only through an HttpOnly cookie; browser logout revokes only that
  refresh-token record.
- Added exact-origin and `X-Requested-With` checks for browser-auth endpoints,
  explicit credentialed CORS origins, and production-secure cookie settings.
- Added the Admin Web login form, in-memory access-token handling, startup
  session restoration and protected routing; the initial dashboard was a
  placeholder and was subsequently expanded in the operations-portal work
  below.
- Added focused API unit/integration and Admin Web tests. The browser-auth
  integration suite passed 6 tests. The Admin Web suite passed 9 tests.
- Admin Web build and lint passed. API typecheck, lint and build passed. API
  unit tests passed 101 tests across 10 suites.
- Full API integration verification after this work passed 45 of 46 tests
  across 7 suites. The browser-auth suite passed all 6 tests. One existing
  admin audit-log integration assertion expects pagination metadata at a
  response path where the endpoint does not currently provide it. The auth
  integration cleanup was updated to remove Milestone 1 dependent records
  before their parent driver profiles.

## Super Admin Operations Portal (Implemented; Verification Pending)

- Added searchable, paginated Super Admin APIs for companies and platform
  users, plus company approval-history retrieval and user details.
- Added Super Admin company and driver account creation. New accounts retain
  the existing pending statuses and the creation action is recorded in the
  admin audit log.
- Extended driver, vehicle, document and audit-log APIs with search/filter
  support and added driver vehicle/document/activity details plus vehicle
  replacement and review history. Document APIs continue returning metadata,
  with private content served only through the guarded download endpoint.
- Added Admin Web company, driver, vehicle, compliance, user and audit-log
  management views, account/review actions, retry/error feedback, and an
  API-backed dashboard with recent operational data.
- Added the unapplied additive Prisma migration
  `20261206180000_add_admin_registration_audit_actions` for the two
  admin-created account audit actions.

The portal and API changes are not verified. No tests, lint, typecheck, build,
browser automation, Prisma validation or database migration were run for this
work. The migration has not been applied. No booking, dispatch, trip,
notification, payment, fee or analytics functionality was added.

Refer to [`ROADMAP.md`](./ROADMAP.md) for the remaining MVP milestones:
completing profile/compliance client and storage work; transport requirements,
discovery, assignment and booking lifecycle; notifications and history; direct
transaction records and platform fees; Super Admin booking/financial
operations; and release readiness. B2C consumer ride-hailing remains outside
the current MVP.

## Driver Onboarding Backend & Admin Web Approval — Phase 1

- **Database migration (`20261214071927_add_driver_onboarding_lifecycle`):** Added `DriverOnboardingStatus` (`PENDING_SUBMISSION`, `PENDING_REVIEW`, `APPROVED`, `REJECTED`), `DriverVerificationDecision` (`SUBMITTED`, `RESUBMITTED`, `APPROVED`, `REJECTED`), `DriverProfile.onboardingStatus`, `onboardingSubmittedAt`, `rejectionReason`, and the immutable `DriverVerificationHistory` model, with a safe backfill for existing `driver_profiles`.
- **Scoped Onboarding Authentication & Default-Deny Authorization:** Allowed `PENDING_VERIFICATION` and `REJECTED` drivers to authenticate and rotate refresh tokens while keeping `SUSPENDED` drivers and non-`ACTIVE` `TRAVEL_COMPANY`/`SUPER_ADMIN` accounts blocked. Added `@AllowOnboarding()` and enforced default-deny in `JwtAuthGuard` for non-`ACTIVE` accounts.
- **Centralized Eligibility & Bottom-Up Approval Gating:** Added `OnboardingEligibilityService` evaluating mandatory driver profile fields (allowing `0` driving experience years), mandatory driver documents (`DRIVING_LICENCE` unexpired, `IDENTITY_PROOF`), current vehicle, and all 5 mandatory vehicle documents (`VEHICLE_REGISTRATION`, `VEHICLE_INSURANCE`, `VEHICLE_PUC`, `VEHICLE_FITNESS`, `VEHICLE_PERMIT`). Gated `ComplianceAdminService.approveVehicle` and `AdminService.verifyDriver` inside `FOR UPDATE` transactions.
- **Driver Onboarding & Vehicle Visibility:** Added `GET /api/v1/drivers/me/onboarding` and `POST /api/v1/drivers/me/onboarding/submit` (including resubmission from `REJECTED` without erasing history), exposed `rejectionReason` and `reviewHistory` on `/drivers/me/vehicle`, and enforced vehicle-document scoping on `/drivers/me/vehicle/documents/:documentId/content`.
- **Admin Web Fixes & Onboarding Review UI:** Fixed the runtime crash on vehicle-linked compliance documents (`driverProfile = null`) in Dashboard, Compliance list, and Compliance detail views; added `onboardingStatus` filtering, eligibility checklists, rejection reasons, current vehicle documents, and `DriverVerificationHistory` to Driver management pages.
- **Verification:** API unit tests (13 suites, 130 tests), API integration tests on `cab_booking_test` (7 suites, 47 tests), API lint/typecheck/build, Admin Web Vitest tests (4 suites, 14 tests), Admin Web lint/typecheck/build, and Prisma validation/migration status (`6 migrations` on `cab_booking` and `cab_booking_test`) all passed.

## Driver App — Milestone 2: Expo Foundation & Configuration

- **Expo SDK 58 Scaffold (`apps/driver-app`):** Initialized `@cab-booking/driver-app` with `expo@~58.1.3`, `react-native@0.88.2`, `react@19.3.0`, `expo-router@~58.1.0`, `expo-secure-store`, `expo-document-picker`, `expo-image-picker`, `expo-constants`, `expo-linking`, `expo-splash-screen`, `expo-status-bar`, `expo-system-ui`, `react-native-safe-area-context`, `react-native-screens`, and `@expo/vector-icons`.
- **Monorepo & Tooling Configuration:** Configured `metro.config.js` to watch the monorepo root and resolve pnpm symlinked dependencies across `apps/driver-app/node_modules` and root `node_modules`; added `babel.config.js`, strict `tsconfig.json` (extending `expo/tsconfig.base` without deprecated `baseUrl`), `eslint.config.js` (extending `eslint-config-expo/flat` with `eslint@^9.39.5`), `jest.config.js` (`jest-expo` with pnpm-aware `transformIgnorePatterns`), `app.json` (`Cab Booking Driver`, Android package `com.cabbooking.driver`, placeholder assets in `assets/`), and `.env.example` documenting `EXPO_PUBLIC_API_URL` and Android physical-device LAN IP usage.
- **Native Theme Adapter & Foundation Screen:** Added `apps/driver-app/src/theme/index.ts` adapting `@cab-booking/design-tokens` into numeric React Native spacing/fontSize/radius values, `rgba()` scrim colors, and native elevation presets without modifying `packages/design-tokens`. Added `app/_layout.tsx`, `app/index.tsx`, `src/config/env.ts`, and `src/components/FoundationWelcome.tsx`.
- **Verification:** `npx expo install --check` (`Dependencies are up to date`), `pnpm --filter @cab-booking/driver-app typecheck`, `pnpm --filter @cab-booking/driver-app lint`, `pnpm --filter @cab-booking/driver-app test` (3 suites, 7 tests), `npx expo config --type public`, `pnpm turbo run lint typecheck test --filter=@cab-booking/driver-app`, and `pnpm --filter @cab-booking/driver-app build` (`expo export --platform android`, bundled 1,210 modules and exported Hermes bytecode bundle) all passed. `npx expo start` booted Metro Bundler cleanly. Physical Android Expo Go runtime launch remains for on-device verification.

## Driver App — Dependency Compatibility Audit & Milestone 3 UI System

- **Dependency Compatibility Audit (`apps/driver-app`):** Confirmed Expo SDK 58 (`expo@~58.1.3`, `react@19.3.0`, `react-native@0.88.2`) on physical Android Expo Go 58.0.7; aligned `test-renderer` to `1.3.0` (matching `jest-expo@58.0.16` and `@testing-library/react-native@14.1.1`) and pruned stale `.pnpm` store directories (`react-native@0.89.0`, alternate `expo` peer copy). Verified remaining optional peer notices (`@react-native/community-cli-plugin` → `@react-native/metro-config@0.89.0`, workspace `react-dom@19.3.1` → `react@19.3.0`) are harmless in Android React Native builds.
- **Native Theme Variants (`src/theme/variants.ts`):** Added standalone semantic, typography, button, card, and 48 dp touch-target mappings derived from `src/theme/index.ts` without circular imports or changes to `packages/design-tokens`, preserving WCAG AA contrast (including `secondaryForeground` Navy on Orange buttons and `>13:1` badge text contrast).
- **Reusable Native Components (`src/components/`):** Implemented `ui/` (`AppText`, `AppButton`, `FormField`, `AppInput`, `AppCard`, `AppHeader`, `StatusBadge`), `feedback/` (`LoadingState`, `ErrorState`, `EmptyState`), barrel export `src/components/index.ts`, and temporary `DesignSystemShowcase` wired to `app/index.tsx` while retaining `FoundationWelcome.tsx` and its test.
- **Jest Setup & Tests:** Configured `standard-navigation` transform allowance in `jest.config.js` and `expo-font` mock in `jest.setup.ts` (avoiding delayed `Font.loadAsync()` state updates). Updated component tests to `await` RNTL v14 async `fireEvent` / `render` helpers.
- **Verification:** `git diff --check`, `npx expo install --check`, TypeScript (`tsc --noEmit`), ESLint (`eslint .`), Jest (`7 suites, 20 tests`), Android export (`expo export --platform android`, `1,222` modules), and `expo start` smoke check all passed. On-device Expo Go showcase check remains for developer confirmation. Next milestone: Milestone 4 (Authentication & Session Persistence).

## Driver App — Backend Logout Hotfix & Milestone 4 Authentication

- **Backend Logout Hotfix (`apps/api/src/auth/`):** Updated `AuthController.logout` to read `user.id` via `@CurrentUser()` instead of `req.user?.sub` (`undefined`), added missing/blank `userId` rejection in `AuthService.logout` while preserving all-device logout, and added controller/service unit tests (`14 suites, 133 tests`) plus HTTP integration tests (`7 suites, 52 tests` on `cab_booking_test`).
- **Driver App Auth Services & Secure Storage:** Added `src/types/api.ts`, `src/types/auth.ts`, `getApiBaseUrl()` in `src/config/env.ts`, atomic `expo-secure-store` token-pair storage in `src/services/auth/tokenStorage.ts` (no passwords stored, no AsyncStorage, no token logging), `fetch`-based `apiClient` in `src/services/api/apiClient.ts` with `AbortController` timeouts, session-epoch tracking, and shared single-flight `/auth/refresh` rotation, plus `authApi` (`/auth/register/driver`, `/auth/login`, `/auth/refresh`, `/auth/me`, empty-body `/auth/logout`).
- **AuthContext, Route Protection & Screens:** Added `AuthProvider` and `AuthGate` (`app/_layout.tsx`, `app/(auth)/login.tsx`, `app/(auth)/register.tsx`, `app/(protected)/index.tsx`), `LoginScreen`, `RegisterScreen` (exact `RegisterDriverDto` fields, handling `401` duplicate email as form error), and minimal `SessionHomeScreen` (email, role, backend status badge, refresh session check, sign out).
- **Verification:** `git diff --check`, `npx expo install --check`, `tsc --noEmit`, `eslint .`, Jest (`14 suites, 44 tests`), and Android `expo export` (`1,237` modules) passed cleanly. Next milestone: Driver operational profile, vehicle, and document onboarding workflows.

## Milestone 5 — Stage 1: Backend Onboarding Lock & Admin Rejection Hardening

- **`PENDING_REVIEW` Mutation Lock (`ProfileService`, `VehicleService`, `ComplianceService`):** Locked `driver_profiles` (`FOR UPDATE`) first inside transactions across `updateDriverProfile`, vehicle `register`/`updateCurrent`/`replace`, and driver/vehicle document uploads (`storeDocument`), throwing `ConflictException` when `onboardingStatus === 'PENDING_REVIEW'` while keeping read-only endpoints, `REJECTED` correction/resubmission, and `APPROVED` post-approval mutations intact. Document byte persistence remains outside the DB transaction with cleanup on race loss.
- **Admin Rejection Guard (`AdminService.rejectDriver`):** Restricted `rejectDriver` to submitted applications with `onboardingStatus === 'PENDING_REVIEW'` and `User.status === 'PENDING_VERIFICATION'`, leaving `suspendUser`/`reactivateUser` untouched.
- **Verification:** API `typecheck`, `lint`, unit tests (`14 suites, 140 tests` with `--runInBand`), and integration tests on `cab_booking_test` (`7 suites, 54 tests`, including HTTP/PostgreSQL concurrency and non-mutation rejection tests) all passed.

## Milestone 5 — Stage 2: Driver App API and Document Upload Foundation

- **`apiClient` Multipart & Blob Support (`apps/driver-app/src/services/api/apiClient.ts`):** Added safe runtime `FormData` detection (preserving multipart bodies without JSON serialization and stripping `Content-Type` case-insensitively so native `fetch` generates the boundary), optional `responseType: 'blob'` handling for private document downloads with JSON error parsing on failure, `UPLOAD_TIMEOUT_MS` (`60_000` ms), `413` fallback normalization (`PAYLOAD_TOO_LARGE` in `src/types/api.ts`), and full preservation of single-flight `/auth/refresh` rotation, retry-once, and `sessionEpoch` protection.
- **Expo Picker Config (`apps/driver-app/app.json`):** Added `"expo-document-picker"` and `"expo-image-picker"` config plugins with permission descriptions and `microphonePermission: false`.
- **Onboarding Types & Service Modules (`apps/driver-app/src/`):** Added exact DTO/response contracts in `src/types/onboarding.ts`, `onboardingApi` (`src/services/onboarding/onboardingApi.ts`), `complianceApi` (`src/services/compliance/complianceApi.ts`), and `documentUpload.ts` (`src/services/compliance/documentUpload.ts`) covering MIME normalization (`image/jpg` -> `image/jpeg`, extension fallback only when omitted), `file://`/`content://` URI validation, `1 <= size <= 10 MiB`, driver/vehicle scope checks, required future ISO expiry validation, conditional `FormData` construction (omitting empty `expiresAt`), and picker wrappers.
- **Verification:** Driver App `typecheck`, `lint`, `jest` (`17 suites, 64 tests`), `expo export --platform android`, `npx expo install --check`, and `git diff --check` all passed cleanly.

## Milestone 5 — Stage 3: Driver App Onboarding Experience

- **Onboarding State Management (`apps/driver-app/src/features/onboarding/OnboardingContext.tsx`):** Added `OnboardingProvider` / `useOnboarding` hydrating `onboardingApi` and `complianceApi` via `Promise.allSettled`, handling `404` current vehicle as `vehicle = null`, preserving working views on partial failures, resetting state on user change/logout, guarding against duplicate submit calls, and exposing `isEditLocked` (`onboardingStatus === 'PENDING_REVIEW'`).
- **Validation, Status Mapping & Shared Components (`src/features/onboarding/`):** Added DTO-aligned validation (`validation.ts` supporting `0` driving experience years, vehicle specs, distinct replacement registration, and strict calendar `YYYY-MM-DD` expiry checks), centralized badge/label mapping (`statusMapping.ts`), `OnboardingBanner`, `OptionChipGroup`, and reusable `DocumentChecklistCard` (PDF/library/camera pickers, image preview / PDF metadata, upload lifecycle phases, rejection feedback, and read-only lock).
- **Protected Onboarding Screens & Routes (`app/(protected)/`):** Implemented `OnboardingDashboardScreen` (replacing index while preserving `SessionHomeScreen.tsx`), `ProfileScreen`, `PersonalDocumentsScreen`, `VehicleScreen` (register, edit with reset-verification confirmation, separate replacement, and collapsible history), `VehicleDocumentsScreen`, and `ReviewSubmitScreen` (authoritative backend blockers/eligibility + confirmation).
- **Axios Migration & Networking Cleanup (`apps/driver-app/src/services/api/apiClient.ts`, `complianceApi.ts`, `src/types/api.ts`, `package.json`):** Replaced the dual `fetch` + custom `XMLHttpRequest` transport layer with a single `axios` (`1.22.0`) client configured with React Native's `xhr` adapter, centralized request/response interceptors, `AxiosHeaders` header normalization (`Content-Type: null` for `FormData` so native OkHttp generates multipart boundaries for `file://` and `content://` URIs), `responseType: 'blob'` binary download handling (including RN `Blob` error parsing via `FileReader`), upload progress/cancellation forwarding, single-flight `/auth/refresh` rotation with retry-once and `sessionEpoch` protection, `ApiClientError.cause`, and redacted `__DEV__` diagnostics. Removed obsolete `fetchImpl`/`xhrFactory`/`XhrLike`/manual timeout wrappers while preserving all feature APIs (`authApi`, `onboardingApi`, `complianceApi`).
- **Native Document Expiry Date Picker (`apps/driver-app/src/components/ui/AppDatePicker.tsx`, `DocumentChecklistCard.tsx`, `app.json`):** Replaced the raw expiry text input on expiry-bearing documents (`DRIVING_LICENCE`, `VEHICLE_INSURANCE`, `VEHICLE_FITNESS`, `VEHICLE_PERMIT`, `VEHICLE_PUC`) with `@react-native-community/datetimepicker@9.2.1` wrapped in `AppDatePicker`. Displays selected dates as `DD MMM YYYY`, stores and submits `YYYY-MM-DD`, sets `minimumDate` to restrict past dates, preserves the previously selected date on cancellation, does not require expiry dates for non-expiry documents, and respects the `PENDING_REVIEW` edit lock.
- **Verification:** Driver App `typecheck`, `lint`, `jest`, `expo export --platform android`, `npx expo install --check`, and `git diff --check` updated after Axios migration, cleanup, and native date-picker changes (physical Android testing pending verification on device).
