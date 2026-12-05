# Coding Standards

Applies to all TypeScript in the monorepo.

## Language & types

- TypeScript `strict` mode is mandatory (inherited from `tsconfig.base.json`).
- No `any`. Use `unknown` and narrow, or define a precise type.
- Export explicit types for public APIs; avoid leaking internal types.
- Use `import type` for type-only imports (enforced by ESLint).
- Prefix unused params/vars with `_`.
- **Every relative import must include the `.js` extension** — this includes regular imports, type-only imports (`import type`), and barrel exports. Package imports (e.g., `@nestjs/common`) do NOT use `.js` extension.
- Example (correct):
  ```ts
  import { AuthService } from './auth.service.js';
  import type { AuthenticatedUser } from './interfaces/authenticated-user.interface.js';
  import type { UserRole } from '@cab-booking/shared-types';
  ```
- Example (incorrect):
  ```ts
  import { AuthService } from './auth.service';  // missing .js
  ```

## Formatting & linting

- Prettier is the single source of truth for formatting — run `pnpm format`.
- Do not hand-format around Prettier; configure via `.prettierrc.json`.
- ESLint must pass: `pnpm lint`. Do not disable rules without a comment explaining why.
- Keep files focused; extract when a file exceeds ~300 lines.

## Naming

- `PascalCase` for types, classes, enums.
- `camelCase` for variables, functions, methods.
- `kebab-case` for file names (except React components: `PascalCase`).
- Package names are scoped: `@cab-booking/<name>`.

## Dependencies

- Avoid unnecessary dependencies; justify each new one.
- Pin versions compatible with Node 24 / pnpm 10.
- Shared tooling (TS, ESLint, Prettier, Turbo) lives in the root `devDependencies` only — do not duplicate per workspace.
- Use only libraries already adopted by the codebase unless agreed otherwise.

## Commits & hygiene

- No secrets, keys or `.env` files committed (see `.gitignore`).
- Keep changes small and scoped; do not mix refactors with features.
- Do not commit build output, caches, or `node_modules`.

## NestJS Dependency Injection and TypeScript Imports

- Any class used as a NestJS dependency-injection token must use a runtime import, never `import type`.
- This applies to constructor-injected services, guards, interceptors, pipes, strategies, and other providers.
- Use `import type` for interfaces, type aliases, DTO type-only references, and other declarations that are not needed at runtime.
- Preserve `experimentalDecorators` and `emitDecoratorMetadata` in the API TypeScript configuration.
- After adding or modifying constructor dependencies, verify the compiled `design:paramtypes` metadata when necessary.
- Do not replace runtime class imports with type-only imports merely to satisfy import-style preferences.
- Prefer explicit `@Inject(TOKEN)` only when a custom injection token or a specific DI requirement calls for it.

## ESM Import Conventions (NEW)

- All relative imports in `.ts` files must include `.js` extension.
- Type-only imports from local files must use `import type` with `.js` extension.
- Package-level imports (e.g., `@nestjs/core`, `argon2`) must NOT include `.js` extension.
- Barrel exports (`index.ts`) are imported with `.js` extension: `import { X } from './index.js'`.
- This convention is enforced by the TypeScript `NodeNext` module resolution and must be consistent across the entire monorepo.

## Database and Prisma

- Use Prisma 7 with the existing PostgreSQL adapter configuration.
- Use transactions for operations involving multiple related records.
- Never change an existing migration to modify already-applied database history.
- Avoid destructive schema changes without explicit review.
- Keep database naming conventions consistent.

## General coding conventions

Inspect the existing repository conventions and document the agreed rules for:

- Naming.
- Folder structure.
- Error handling.
- Logging.
- DTO validation.
- Dependency injection.
- Testing.
- Environment configuration.
- Security.
- API response conventions.

Do not introduce arbitrary conventions without considering the existing implementation.
