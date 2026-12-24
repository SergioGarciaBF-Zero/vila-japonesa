import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

const pureLayerMessage =
  'game/, iso/ e o gerador de arte são funções puras, sem acesso ao DOM (CLAUDE.md, seção 4).';

const browserGlobals = [
  'window',
  'document',
  'navigator',
  'location',
  'localStorage',
  'sessionStorage',
  'globalThis',
  'self',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'devicePixelRatio',
  'Image',
  'OffscreenCanvas',
  'AudioContext',
  'alert',
  'confirm',
  'prompt',
];

export default defineConfig(
  globalIgnores(['dist/', 'coverage/']),
  js.configs.recommended,
  tseslint.configs.strict,
  {
    rules: {
      eqeqeq: 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
    },
  },
  {
    files: ['src/game/**/*.ts', 'src/iso/**/*.ts', 'src/art/**/*.ts'],
    // Único arquivo de art/ que cria imagens de verdade.
    ignores: ['src/art/sprites.ts'],
    rules: {
      'no-restricted-globals': [
        'error',
        ...browserGlobals.map((name) => ({ name, message: pureLayerMessage })),
      ],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/render/**', '**/ui/**', '**/input/**', '**/art/sprites*'],
              message: pureLayerMessage,
            },
          ],
        },
      ],
    },
  },
  prettier,
);
