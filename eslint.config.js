const js = require('@eslint/js');
const globals = require('globals');

module.exports = [
  {
    ignores: ['node_modules/**', 'coverage/**', 'docs/assets/**', '*.tgz']
  },
  js.configs.recommended,
  {
    files: ['index.js', 'lib/china-grid.js'],
    languageOptions: {
      ecmaVersion: 2018,
      sourceType: 'script',
      globals: {
        ...globals.browser,
        ...globals.node,
        define: 'readonly'
      }
    }
  },
  {
    files: ['index.mjs', 'lib/china-grid.mjs', 'eslint.config.js'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: globals.node
    }
  },
  {
    files: ['test/**/*.js', 'scripts/**/*.js', 'experimental/**/*.js', 'examples/**/*.js'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'commonjs',
      globals: globals.node
    }
  }
];
