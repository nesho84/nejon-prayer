// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    // Test mocks use require() and unnamed components
    files: ['__tests__/**'],
    rules: { 'react/display-name': 'off', '@typescript-eslint/no-require-imports': 'off' },
  },
]);
