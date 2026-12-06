import path from 'node:path';

import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import prettier from 'eslint-config-prettier/flat';
import { createTypeScriptImportResolver } from 'eslint-import-resolver-typescript';
import importX from 'eslint-plugin-import-x';
import sonarjs from 'eslint-plugin-sonarjs';
import unicorn from 'eslint-plugin-unicorn';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const KEBAB_FILE = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\.[a-z0-9]+(?:-[a-z0-9]+)*)*$/;
const local = {
  rules: {
    'no-comments': {
      meta: { type: 'suggestion', schema: [] },
      create(context) {
        return {
          Program() {
            for (const comment of context.sourceCode.getAllComments()) {
              if (comment.type !== 'Shebang') {
                context.report({
                  loc: comment.loc,
                  message:
                    'No comments. Let names and structure explain the code; put the why in AGENTS.md or the PR.',
                });
              }
            }
          },
        };
      },
    },
    'kebab-file-name': {
      meta: { type: 'suggestion', schema: [] },
      create(context) {
        const base = path.basename(context.filename).replace(/\.[^.]+$/, '');
        return KEBAB_FILE.test(base)
          ? {}
          : {
              Program(node) {
                context.report({
                  node,
                  message: `File name "${path.basename(context.filename)}" must be kebab-case.`,
                });
              },
            };
      },
    },
  },
};

const CLEAN_CODE_RULES = {
  complexity: ['error', 8],
  'max-depth': ['error', 3],
  'max-params': ['error', 3],
  'max-lines-per-function': [
    'error',
    { max: 40, skipBlankLines: true, skipComments: true },
  ],
  'max-nested-callbacks': ['error', 3],
  'no-nested-ternary': 'error',
  'no-else-return': ['error', { allowElseIf: false }],
  'no-param-reassign': ['error', { props: true }],
  'no-implicit-coercion': 'error',
  'no-negated-condition': 'error',
  eqeqeq: 'error',
  'prefer-const': 'error',
  '@typescript-eslint/restrict-template-expressions': [
    'error',
    { allowNumber: true },
  ],
  'sonarjs/no-clear-text-protocols': 'off',
  'sonarjs/no-hardcoded-ip': 'off',
  'sonarjs/publicly-writable-directories': 'off',
  'object-shorthand': 'error',
  'sonarjs/cognitive-complexity': ['error', 10],
  'unicorn/consistent-function-scoping': 'error',
  'unicorn/no-for-each': 'error',
  'unicorn/no-lonely-if': 'error',
  'unicorn/prefer-at': 'error',
  'unicorn/prefer-node-protocol': 'error',
  'unicorn/prefer-spread': 'error',
  'unicorn/prefer-string-replace-all': 'error',
  'unicorn/prefer-ternary': ['error', 'only-single-line'],
  'unicorn/prefer-type-error': 'error',
  'unicorn/throw-new-error': 'error',
  'import-x/first': 'error',
  'import-x/newline-after-import': 'error',
  'import-x/no-cycle': 'error',
  'import-x/no-duplicates': 'error',
  'import-x/order': [
    'error',
    {
      groups: ['builtin', 'external', ['parent', 'sibling', 'index']],
      'newlines-between': 'always',
      alphabetize: { order: 'asc', caseInsensitive: true },
    },
  ],
  'local/no-comments': 'error',
};

const TEST_RELAXED_RULES = {
  '@typescript-eslint/require-await': 'off',
  'max-lines-per-function': 'off',
  'max-nested-callbacks': 'off',
  'max-params': 'off',
  'sonarjs/no-duplicate-string': 'off',
  'unicorn/consistent-function-scoping': 'off',
};

const restrict = (...patterns) => ({
  'no-restricted-imports': ['error', { patterns }],
});

const SERVER = 'apps/server/src';
const MODEL = {
  regex: '^(?!\\./)',
  message:
    'A model imports only models of its own feature, never frameworks or node modules.',
};
const PORT = {
  regex: '^(?!\\./|\\.\\./model/)',
  message: 'A port imports only models of its own feature.',
};
const USECASE = {
  regex:
    '^(?!\\./|\\.\\./(model|port)/|\\.\\./\\.\\./[a-z-]+/(model|port|usecase)/)',
  message:
    "A use case imports only models, ports and other features' use cases. Implementations come in through ports.",
};
const OTHER_ADAPTER = {
  regex: '^\\.\\./\\.\\./[a-z-]+/adapter/',
  message: "Do not import another feature's adapter. Wire them in main.ts.",
};
const COMMON = {
  regex: '(^|/)domain/',
  message: 'common knows nothing about the domain.',
};

const WEB_FEATURES = [
  'access',
  'home-hint',
  'upload',
  'inbox',
  'text',
  'bench',
  'radar',
  'approval',
  'activity',
  'invite',
];
const otherWebFeatures = (name) => ({
  regex: `^\\.\\./(${WEB_FEATURES.filter((f) => f !== name).join('|')})/`,
  message:
    'Features do not import each other. Put shared code in api/, components/ or lib/.',
});
const WEB_SHARED = {
  regex: '(^|/)features/',
  message: 'Shared code knows nothing about features.',
};
const WEB_LIB = {
  regex: '(^|/)(features|components|api)/',
  message: 'lib holds plain helpers and knows nothing about the page.',
};
const PACKAGE_TO_APP = {
  regex: '(^|/)apps/|^@ferry/(server|web)',
  message: 'Packages know nothing about the apps.',
};

export default defineConfig([
  globalIgnores([
    '**/dist/**',
    '**/bundle/**',
    '**/node_modules/**',
    '**/.turbo/**',
  ]),
  {
    files: ['**/*.{js,mjs,ts}'],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['apps/**/*.ts', 'packages/**/*.ts'],
    extends: [
      tseslint.configs.strictTypeChecked,
      tseslint.configs.stylisticTypeChecked,
      sonarjs.configs.recommended,
    ],
    plugins: { local, unicorn, 'import-x': importX },
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    settings: {
      'import-x/resolver-next': [createTypeScriptImportResolver()],
    },
    rules: CLEAN_CODE_RULES,
  },
  {
    files: ['**/test/**/*.ts'],
    rules: TEST_RELAXED_RULES,
  },
  {
    files: ['apps/web/src/**/*.ts'],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['apps/**/*.ts', 'packages/**/*.ts'],
    ignores: ['**/*.spec.ts', '**/*.e2e-spec.ts'],
    rules: { 'max-lines': ['error', { max: 500 }] },
  },
  {
    files: ['apps/**/*.ts', 'packages/**/*.ts'],
    plugins: { local },
    rules: { 'local/kebab-file-name': 'error' },
  },
  {
    files: [`${SERVER}/domain/*/model/**/*.ts`],
    rules: restrict(MODEL),
  },
  {
    files: [`${SERVER}/domain/*/port/**/*.ts`],
    rules: restrict(PORT),
  },
  {
    files: [`${SERVER}/domain/*/usecase/**/*.ts`],
    rules: restrict(USECASE),
  },
  {
    files: [`${SERVER}/domain/*/adapter/**/*.ts`],
    rules: restrict(OTHER_ADAPTER),
  },
  {
    files: [`${SERVER}/common/**/*.ts`],
    rules: restrict(COMMON),
  },
  ...WEB_FEATURES.map((name) => ({
    files: [`apps/web/src/features/${name}/**/*.ts`],
    rules: restrict(otherWebFeatures(name)),
  })),
  {
    files: ['apps/web/src/api/**/*.ts', 'apps/web/src/components/**/*.ts'],
    rules: restrict(WEB_SHARED),
  },
  {
    files: ['apps/web/src/lib/**/*.ts'],
    rules: restrict(WEB_LIB),
  },
  {
    files: ['packages/**/*.ts'],
    rules: restrict(PACKAGE_TO_APP),
  },
  prettier,
]);
