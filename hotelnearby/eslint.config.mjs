import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FlatCompat } from '@eslint/eslintrc';

const __dirname = dirname(fileURLToPath(import.meta.url));

// eslint-config-next@15 ships legacy (eslintrc) configs, so load it through FlatCompat.
const compat = new FlatCompat({ baseDirectory: __dirname });

const eslintConfig = [
  ...compat.extends('next/core-web-vitals', 'next/typescript'),
  {
    // Reported as warnings so they don't block `next build`; tighten later.
    rules: {
      '@typescript-eslint/no-explicit-any': 'warn',
      // /admin/*/export are file-download route handlers, so a plain <a> is correct there.
      '@next/next/no-html-link-for-pages': 'off',
    },
  },
  {
    ignores: ['.next/**', 'out/**', 'build/**', 'next-env.d.ts', 'components/ui/**'],
  },
];

export default eslintConfig;
