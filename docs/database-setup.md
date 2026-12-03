# Database Setup — Cab Booking Platform

This document describes how to configure and manage the PostgreSQL + PostGIS
database for the `apps/api` NestJS backend.

## 1. PostgreSQL Configuration

The backend connects to an existing PostgreSQL 16 database:

| Setting         | Value                                |
| --------------- | ------------------------------------ |
| Host            | `localhost`                          |
| Port            | `5432`                               |
| Database        | `cab_booking`                        |
| Username        | `cab_booking_user`                   |
| Password        | Set locally (never committed)        |
| Schema          | `public`                             |
| Extension       | PostGIS 3.4.2 (already enabled)      |

## 2. Environment Variables

Copy `apps/api/.env.example` to `apps/api/.env` and replace `CHANGE_ME` with
your actual password:

```bash
cp apps/api/.env.example apps/api/.env
```

Then edit `apps/api/.env` and set `DATABASE_URL` with your real password:

```
DATABASE_URL="postgresql://cab_booking_user:YOUR_ACTUAL_PASSWORD@localhost:5432/cab_booking?schema=public"
```

### URL-encoding special characters

If your password contains special characters (e.g. `@`, `#`, `/`, `:`, space),
URL-encode them in the connection string:

| Character | Encoded |
| --------- | ------- |
| `@`       | `%40`   |
| `#`       | `%23`   |
| `/`       | `%2F`   |
| `:`       | `%3A`   |
| space     | `%20`   |

Example with a password containing `@`:

```
DATABASE_URL="postgresql://cab_booking_user:Pa%40ssw0rd@localhost:5432/cab_booking?schema=public"
```

**Never commit `.env`** — it is already in `.gitignore`.

## 3. Prisma

### Version

Prisma **6.19.3** (current stable 6.x line). Prisma 6 uses `schema.prisma`
only — there is no `prisma.yml` configuration file.

### Files

- `apps/api/prisma/schema.prisma` — Prisma schema (datasource + generator, no business models yet)
- `apps/api/src/prisma/prisma.service.ts` — NestJS-aware Prisma service
- `apps/api/src/prisma/prisma.module.ts` — Provides `PrismaService`

### Commands

| Command                              | Description                       |
| ------------------------------------ | --------------------------------- |
| `pnpm --filter @cab-booking/api prisma:generate` | Generate Prisma Client from schema |
| `pnpm --filter @cab-booking/api prisma:migrate:dev` | Create and apply a development migration |
| `pnpm --filter @cab-booking/api prisma:migrate:deploy` | Apply pending migrations (production) |
| `pnpm --filter @cab-booking/api prisma:studio` | Open Prisma Studio (GUI) |

### Workflow

1. Edit `prisma/schema.prisma` to add or modify models.
2. Run `prisma migrate dev` to create a migration file and apply it.
3. Review the generated SQL in `prisma/migrations/` before committing.
4. Run `prisma generate` to regenerate the client.
5. Commit the schema, migration SQL, and generated client.

## 4. Migration Strategy

- **Reuse** the existing `cab_booking` database. Do not drop or recreate it.
- **Do not** use `prisma migrate reset` or `prisma db push`.
- **Do not** create premature business tables (users, drivers, vehicles, etc.).
- **Preserve** the existing PostGIS extension (`CREATE EXTENSION IF NOT EXISTS postgis`).
- Every schema change must be a migration — never manual edits to a live DB.
- Migrations are forward-only and reviewed before applying.

### PostGIS in migrations

Prisma does not have native PostGIS support. To add geometry/geography columns,
use the `Unsupported` type in the schema and raw SQL in the migration:

```prisma
// prisma/schema.prisma
model Trip {
  id        String   @id @default(uuid())
  location  String   @db.Geography(Point, 4326) // via Unsupported + raw SQL
}
```

Migration SQL (example):

```sql
-- prisma/migrations/xxxx_add_location/migration.sql
CREATE EXTENSION IF NOT EXISTS postgis;

ALTER TABLE "Trip" ADD COLUMN "location" geography(Point, 4326);

CREATE INDEX "Trip_location_idx" ON "Trip" USING GIST ("location");
```

Always use `IF NOT EXISTS` for extension creation to keep migrations
idempotent.

## 5. Health Endpoints

| Endpoint              | Method | Description                    |
| --------------------- | ------ | ------------------------------ |
| `/api/v1/health`      | GET    | Basic API health               |
| `/api/v1/health/database` | GET | Database connectivity (PostgreSQL, Prisma, PostGIS) |

Example `GET /api/v1/health/database` response (healthy):

```json
{
  "status": "ok",
  "postgresql": true,
  "prisma": true,
  "postgis": true,
  "postgisVersion": "3.4.2"
}
```

Example response (unhealthy):

```json
{
  "status": "unhealthy",
  "postgresql": false,
  "prisma": false,
  "postgis": false,
  "error": "database_check_failed"
}
```

Never exposes passwords, connection strings, SQL errors, or stack traces.

## 6. Local Development

```bash
# 1. Copy environment file and set your password
cp apps/api/.env.example apps/api/.env
# Edit apps/api/.env with your DATABASE_URL

# 2. Install dependencies
pnpm install

# 3. Generate Prisma Client
pnpm --filter @cab-booking/api prisma:generate

# 4. Build
pnpm --filter @cab-booking/api build

# 5. Start the API
pnpm --filter @cab-booking/api dev

# 6. Verify health
curl http://localhost:3000/api/v1/health
curl http://localhost:3000/api/v1/health/database
```

## 7. Verifying PostGIS

Connect to the database and run:

```sql
SELECT PostGIS_full_version();
SELECT postgis_lib_version();
```

Both should return version `3.4.2` or later.

## Restrictions

- No authentication implemented yet.
- No business tables (users, drivers, vehicles, bookings) created yet.
- No Redis integration configured yet.
- No microservices introduced.