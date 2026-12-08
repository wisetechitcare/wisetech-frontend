/* Standalone ESLint config with ONE purpose: let `wisetech/no-frozen-button` see src/_metronic,
 * which the main .eslintrc.cjs ignores wholesale ("vendored Metronic theme — treat as third-party").
 * That ignore was hiding real Button-migration debt from the ratchet (73 files / 83 import sites,
 * found 2026-12-08 — see docs/FUTURE_ENHANCEMENTS.md).
 *
 * Deliberately does NOT extend the main config or any recommended rule set. _metronic stays
 * exempt from every other design-system rule (no-restricted-syntax, no-legacy-ui, no-legacy-icons,
 * etc.) — re-enabling those against vendored theme code nobody intends to otherwise touch would
 * trade one blind spot for a flood of unrelated noise. This file tracks the one rule that is
 * actually actionable there: a frozen Button import is fixed the same way regardless of which
 * directory it's in.
 *
 * Run with `--no-eslintrc -c` so it REPLACES the root config instead of merging with it:
 *   eslint src/_metronic --ext ts,tsx --no-eslintrc -c .eslintrc.metronic-frozen-button.cjs
 * (see package.json → lint:button:metronic / lint:button:metronic:baseline)
 */
module.exports = {
  root: true,
  parser: '@typescript-eslint/parser',
  parserOptions: { ecmaVersion: 'latest', sourceType: 'module', ecmaFeatures: { jsx: true } },
  /* Registered (not extended) so the vendored files' own `// eslint-disable-next-line <rule>`
   * comments resolve instead of erroring with "Definition for rule 'X' was not found" — none of
   * these plugins' rules are turned on here. */
  plugins: ['@typescript-eslint', 'react-hooks', 'react-refresh', 'wisetech'],
  rules: { 'wisetech/no-frozen-button': 'error' },
  overrides: [
    {
      /* THE RATCHET (see .eslint-frozen-button-baseline.metronic.cjs; regenerate with
       * `pnpm run lint:button:metronic:baseline`). Existing offenders warn; any other _metronic
       * file with a new frozen import errors — this one directory can no longer silently regress. */
      files: require('./.eslint-frozen-button-baseline.metronic.cjs'),
      rules: { 'wisetech/no-frozen-button': 'warn' },
    },
  ],
};
