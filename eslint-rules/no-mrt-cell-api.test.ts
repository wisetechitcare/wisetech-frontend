// @vitest-environment node
import { describe, it } from 'vitest';
import { createRequire } from 'node:module';
import { RuleTester } from 'eslint';

const require = createRequire(import.meta.url);
const rule = require('./no-mrt-cell-api.cjs');

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const tester = new RuleTester({
  parser: require.resolve('@typescript-eslint/parser'),
  parserOptions: { ecmaVersion: 2022, sourceType: 'module', ecmaFeatures: { jsx: true } },
});

const bad = (code: string) => ({ code, errors: 1 });

tester.run('no-mrt-cell-api', rule, {
  valid: [
    'const col = { cell: ({ getValue }) => getValue() };',
    'const renderedCellValue = getValue();',
    'const color = colorMap[renderedCellValue];',
    'const col = { cell: ({ row }) => row.original.name };',
  ],
  invalid: [
    bad('const col = { cell: ({ renderedCellValue }) => renderedCellValue };'),
    bad('const col = { cell: (ctx) => ctx.renderedCellValue };'),
    bad('function Cell({ renderedCellValue, row }) { return null; }'),
  ],
});
