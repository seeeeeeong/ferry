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
                  message: `파일 이름 "${path.basename(context.filename)}" 은 kebab-case 로 쓴다.`,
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
  message: '모델은 같은 기능의 모델만 안다. 프레임워크와 node 모듈을 모른다.',
};
const PORT = {
  regex: '^(?!\\./|\\.\\./model/)',
  message: '포트는 같은 기능의 모델만 안다.',
};
const USECASE = {
  regex:
    '^(?!\\./|\\.\\./(model|port)/|\\.\\./\\.\\./[a-z-]+/(model|port|usecase)/)',
  message:
    '유스케이스는 모델, 포트, 다른 기능의 유스케이스만 안다. 구현은 포트로 받는다.',
};
const OTHER_ADAPTER = {
  regex: '^\\.\\./\\.\\./[a-z-]+/adapter/',
  message: '다른 기능의 어댑터는 쓰지 않는다. 조립은 main.ts 에서 한다.',
};
const COMMON = {
  regex: '(^|/)domain/',
  message: 'common 은 도메인을 모른다.',
};

const WEB_FEATURES = ['upload', 'inbox', 'text'];
const otherWebFeatures = (name) => ({
  regex: `^\\.\\./(${WEB_FEATURES.filter((f) => f !== name).join('|')})/`,
  message:
    '기능끼리는 import 하지 않는다. 같이 쓰는 것은 api/ 나 lib/ 에 둔다.',
});
const WEB_SHARED = {
  regex: '(^|/)features/',
  message: '공용 코드는 기능을 모른다.',
};
const PACKAGE_TO_APP = {
  regex: '(^|/)apps/|^@localdrop/(server|web)',
  message: '패키지는 앱을 모른다.',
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
