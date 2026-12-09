/* Local ESLint plugin: eslint-plugin-wisetech (linked from package.json). */
module.exports = {
  rules: {
    'no-legacy-icons': require('./no-legacy-icons.cjs'),
    'no-legacy-ui': require('./no-legacy-ui.cjs'),
    'no-frozen-button': require('./no-frozen-button.cjs'),
    'no-mrt-cell-api': require('./no-mrt-cell-api.cjs'),
  },
};
