import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import globals from 'globals';

const eslintConfig = defineConfig([
  ...nextVitals,
  globalIgnores([
    '.next/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
    'node_modules/**',
    'test-results/**',
    'playwright-report/**',
  ]),
  {
    // Several effects hydrate state from browser storage or SWR data, which
    // is external to React; those updates cannot be expressed as render state.
    rules: { 'react-hooks/set-state-in-effect': 'off' },
  },
  {
    files: ['scripts/**/*.mjs', 'tests/**/*.ts', '*.config.mjs', '*.config.ts'],
    languageOptions: { globals: { ...globals.node } },
    rules: { '@next/next/no-html-link-for-pages': 'off' },
  },
]);

export default eslintConfig;
