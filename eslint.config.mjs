import path from 'node:path';

import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import prettier from 'eslint-config-prettier/flat';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const KEBAB_FILE = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\.[a-z0-9]+(?:-[a-z0-9]+)*)*$/;
const local = {
  rules: {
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

const WEB_FEATURES = ['upload', 'inbox', 'text'];
const otherWebFeatures = (name) => ({
  regex: `^\\.\\./(${WEB_FEATURES.filter((f) => f !== name).join('|')})/`,
  message:
    'Features do not import each other. Put shared code in api/ or lib/.',
});
const WEB_SHARED = {
  regex: '(^|/)features/',
  message: 'Shared code knows nothing about features.',
};
const PACKAGE_TO_APP = {
  regex: '(^|/)apps/|^@localdrop/(server|web)',
  message: 'Packages know nothing about the apps.',
};

export default defineConfig([
  globalIgnores(['**/dist/**', '**/node_modules/**', '**/.turbo/**']),
  {
    files: ['**/*.{js,mjs,ts}'],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    languageOptions: { globals: globals.node },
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
    files: ['apps/web/src/api/**/*.ts', 'apps/web/src/lib/**/*.ts'],
    rules: restrict(WEB_SHARED),
  },
  {
    files: ['packages/**/*.ts'],
    rules: restrict(PACKAGE_TO_APP),
  },
  prettier,
]);
