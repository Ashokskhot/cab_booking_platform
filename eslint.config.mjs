// @ts-check
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

// https://eslint.org/docs/deprecation-state/flat-configuration
export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/build/**',
      '**/.expo/**',
      '**/coverage/**',
      '**/.turbo/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  // Narrowly scoped override: the @typescript-eslint/consistent-type-imports rule
  // incorrectly flags NestJS runtime DI imports (ConfigService, Logger, PrismaService,
  // Controller/GET/POST/Body, HealthService) as type-only. These must remain runtime
  // imports for NestJS decorator metadata and dependency injection to work correctly.
  // This override applies the rule as-off for the API source tree only.
  {
    files: ['apps/api/src/**/*.ts'],
    rules: {
      '@typescript-eslint/consistent-type-imports': 'off',
    },
  }
);
