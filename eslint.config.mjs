// ESLint flat config. CI lints only files changed in a pull request (scripts/lint-changed.cjs),
// so the existing code is brought up to these rules gradually while new code must meet them.
import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import jsxA11y from 'eslint-plugin-jsx-a11y';

export default tseslint.config(
  {
    ignores: [
      'build/**',
      'build-*/**',
      'storybook-static/**',
      'node_modules/**',
      'coverage/**',
      '.tmp/**',
      'artifacts/**',
      'release/**',
      'test-infrastructure/**',
      'public/**',
      'src/i18n/locales/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  jsxA11y.flatConfigs.recommended,
  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: { globals: { ...globals.browser } },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      // Classic hook rules only; the React Compiler rules in v7 are not adopted yet.
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',

      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none', ignoreRestSiblings: true },
      ],
      'no-console': ['warn', { allow: ['warn', 'error'] }],
      eqeqeq: ['error', 'smart'],
      'no-restricted-syntax': [
        'error',
        {
          // Use design tokens (bg-tr-*, text-tr-*) instead of per-component theme branches.
          selector: "ConditionalExpression[test.name='isDark'][consequent.type='Literal']",
          message:
            "Use design-system token classes (bg-tr-surface, text-tr-text-primary, ...) instead of isDark ? '...' : '...'.",
        },
      ],
      // Dialogs deliberately move focus to their first field.
      'jsx-a11y/no-autofocus': 'off',
      // Scrollable <pre> blocks and the read-receipt icon are focusable so keyboard users can scroll / read them.
      'jsx-a11y/no-noninteractive-tabindex': [
        'error',
        { tags: ['pre'], roles: ['tabpanel', 'img', 'region', 'group'] },
      ],
      // Responsive tables switch to display:block on small screens; explicit row/cell roles keep the table semantics.
      'jsx-a11y/no-interactive-element-to-noninteractive-role': [
        'error',
        { tr: ['none', 'presentation', 'row'], td: ['cell'], canvas: ['img'] },
      ],
      // Labels may wrap a control a few levels deep, or one of our date picker components.
      'jsx-a11y/label-has-associated-control': [
        'error',
        { assert: 'either', depth: 4, controlComponents: ['DatePicker', 'DateInput', 'DateTimePicker'] },
      ],
      // Wrappers may listen for keydown (Escape / Enter delegation); click handlers still need real controls.
      'jsx-a11y/no-static-element-interactions': [
        'error',
        { handlers: ['onClick', 'onMouseDown', 'onMouseUp', 'onKeyPress', 'onKeyUp'] },
      ],
      // Same for dialogs and labelled groups/sections: keydown there is a focus trap, Escape or arrow-key scrolling
      // for the focus inside them. Pointer handlers on non-interactive elements are still reported.
      'jsx-a11y/no-noninteractive-element-interactions': [
        'error',
        { handlers: ['onClick', 'onMouseDown', 'onMouseUp', 'onKeyPress', 'onKeyUp'] },
      ],
    },
  },
  {
    files: [
      'src/**/*.test.{ts,tsx}',
      'src/test/setupTests.ts',
      'src/**/*.stories.tsx',
      'e2e/**/*.ts',
      'visual/**/*.ts',
    ],
    languageOptions: { globals: { ...globals.browser, ...globals.jest, ...globals.node } },
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      'no-restricted-syntax': 'off',
      'no-console': 'off',
      // Mocks routinely use jest.requireActual/require and loose callback types.
      '@typescript-eslint/no-require-imports': 'off',
      '@typescript-eslint/no-unsafe-function-type': 'off',
    },
  },
  {
    // Live call audio/video has no caption track; captions cannot exist for real-time streams.
    files: ['src/features/voice-calls/**/*.tsx'],
    rules: { 'jsx-a11y/media-has-caption': 'off' },
  },
  {
    files: ['**/*.{js,cjs,mjs}'],
    languageOptions: { globals: { ...globals.node } },
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
);
