# Coding Standards

Applies to all TypeScript in the monorepo.

## Language & types

- TypeScript `strict` mode is mandatory (inherited from `tsconfig.base.json`).
- No `any`. Use `unknown` and narrow, or define a precise type.
- Export explicit types for public APIs; avoid leaking internal types.
- Use `import type` for type-only imports (enforced by ESLint).
- Prefix unused params/vars with `_`.

## Formatting & linting

- Prettier is the single source of truth for formatting — run `pnpm format`.
- Do not hand-format around Prettier; configure via `.prettierrc.json`.
- ESLint must pass: `pnpm lint`. Do not disable rules without a comment
  explaining why.
- Keep files focused; extract when a file exceeds ~300 lines.

## Naming

- `PascalCase` for types, classes, enums.
- `camelCase` for variables, functions, methods.
- `kebab-case` for file names (except React components: `PascalCase`).
- Package names are scoped: `@cab-booking/<name>`.

## Dependencies

- Avoid unnecessary dependencies; justify each new one.
- Pin versions compatible with Node 24 / pnpm 10.
- Shared tooling (TS, ESLint, Prettier, Turbo) lives in the root
  `devDependencies` only — do not duplicate per workspace.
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