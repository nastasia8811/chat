import path from 'node:path'
import { fileURLToPath } from 'node:url'

import js from '@eslint/js'
import globals from 'globals'
import tseslint from 'typescript-eslint'
import prettierPlugin from 'eslint-plugin-prettier'
import preferArrow from 'eslint-plugin-prefer-arrow'
import { FlatCompat } from '@eslint/eslintrc'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const compat = new FlatCompat({ baseDirectory: __dirname })

export default [
  {
    ignores: [
      'node_modules/**',
      '.next/**',
      'out/**',
      'build/**',
      'next-env.d.ts',
      '*.config.{js,mjs,mts}'
    ]
  },

  js.configs.recommended,

  ...tseslint.configs.recommendedTypeChecked.map(cfg => ({
    ...cfg,
    files: ['**/*.ts']
  })),

  {
    files: ['**/*.ts'],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: __dirname
      },
      globals: { ...globals.node }
    }
  },

  ...compat.extends('next/core-web-vitals'),

  {
    plugins: { prettier: prettierPlugin },
    rules: { 'prettier/prettier': 'warn' }
  },

  {
    files: ['**/*.ts'],
    plugins: { 'prefer-arrow': preferArrow, '@typescript-eslint': tseslint.plugin },
    rules: {
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': [
        'warn',
        { argsIgnorePattern: '^_', destructuredArrayIgnorePattern: '^_', varsIgnorePattern: '^_' }
      ],
      '@typescript-eslint/no-explicit-any': 'error',
      'no-shadow': 'off',
      '@typescript-eslint/no-shadow': 'warn',
      'prefer-const': 'error',
      'func-style': ['error', 'expression'],
      'prefer-arrow/prefer-arrow-functions': [
        'warn',
        { disallowPrototype: true, singleReturnOnly: false }
      ],
      'no-console': ['warn', { allow: ['warn', 'error', 'info'] }]
    }
  }
]
