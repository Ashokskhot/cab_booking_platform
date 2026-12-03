// @ts-check
// Re-export the root flat ESLint config so `eslint .` works inside this workspace.
// See ../../eslint.config.mjs for the actual rules.
import base from '../../eslint.config.mjs';

export default [
  ...base,
  // CommonJS globals for .cjs config files (e.g. jest.config.cjs).
  {
    files: ['**/*.cjs'],
    languageOptions: {
      globals: {
        module: true,
        require: true,
      },
    },
  },
];