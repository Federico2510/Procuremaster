import { FlatCompat } from '@eslint/eslintrc'

const compat = new FlatCompat({
  baseDirectory: import.meta.dirname,
})

const eslintConfig = [
  { ignores: ['.next/**', 'node_modules/**', 'playwright-report/**', 'test-results/**', 'mobile/**'] },
  ...compat.extends('next/core-web-vitals', 'next/typescript'),
  {
    rules: {
      'no-console': 'warn',
    },
  },
  {
    // Playwright's fixture `use()` callback isn't a React hook — the
    // react-hooks plugin's naming heuristic (any function literally named
    // `use...`) false-positives on it since these fixture functions
    // (`pmPage`, `dhPage`, `faPage`) don't start with "use" themselves.
    files: ['tests/**'],
    rules: {
      'react-hooks/rules-of-hooks': 'off',
    },
  },
]

export default eslintConfig
