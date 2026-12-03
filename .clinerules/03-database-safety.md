# Database Safety

The data layer is introduced in a later phase. These rules apply from day one
so we never take unsafe shortcuts.

## Ownership

- **Only `apps/api` may access the database.** No app or client connects
  directly.
- All data access goes through a defined data-access layer (repositories /
  services) inside `apps/api`.

## Migrations

- **Do not create or edit database migrations in Phase 1.** There is no
  database yet.
- When migrations are introduced later:
  - Every schema change is a migration — never manual edits to a live DB.
  - Migrations are forward-only and reviewed; no destructive edits to applied
    migrations.
  - Migrations must be reversible or explicitly documented as irreversible.

## Destructive operations

- Never run destructive commands (`DROP`, `TRUNCATE`, mass `DELETE`, force
  push, `prisma migrate reset`, etc.) without explicit human approval.
- Never run commands against production data.
- Do not install or reconfigure PostgreSQL, Redis or Docker in this phase.

## Data integrity

- Validate all input at the boundary using `packages/validation`.
- Use parameterized queries / an ORM — never string-concatenate SQL.
- Keep secrets and connection strings out of source control.

## Backups & recovery

- Any environment with real data must have a documented backup/restore path
  before destructive operations are ever considered.
