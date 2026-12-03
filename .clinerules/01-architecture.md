# Architecture Rules

These rules define the structure of the Cab Booking Platform monorepo. Follow
them for every change.

## Monorepo shape

- This is a **modular monolith**, **not microservices**. Do not introduce
  additional services, brokers or independently deployed backends.
- Workspaces are declared in `pnpm-workspace.yaml`:
  - `apps/*` — deployable applications.
  - `packages/*` — internal libraries shared across apps.
- A single backend, `apps/api` (NestJS), owns the domain and the database.

## Dependency direction (must stay acyclic)

```
apps/{driver-app,company-app,admin-web}
        │  (via @cab-booking/api-client over HTTP)
        ▼
     apps/api  ── uses ──▶  packages/{shared-types,validation,config}
packages/api-client ─────▶  packages/shared-types
```

- `apps/*` may depend on `packages/*`.
- `packages/*` must **never** depend on `apps/*`.
- Do not create circular dependencies between packages.
- Only `apps/api` is allowed to access the database. Clients go through the API.

## Package responsibilities

- `packages/shared-types` — domain types, DTOs, enums. No runtime logic.
- `packages/validation` — runtime validation schemas derived from the types.
- `packages/config` — shared tsconfig / lint / env presets.
- `packages/api-client` — the single typed HTTP client used by all apps.

## Boundaries

- Keep each app and package cohesive and independently understandable.
- Cross-cutting concerns belong in `packages/*`, not duplicated per app.
- Prefer adding to an existing package over creating a new one.
- New workspaces require updating `pnpm-workspace.yaml` and this document.
