// @vitest-environment node
import { describe, it } from 'vitest';
import { createRequire } from 'node:module';
import { RuleTester } from 'eslint';

const require = createRequire(import.meta.url);
const rule = require('./no-frozen-button.cjs');

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const tester = new RuleTester({
  parser: require.resolve('@typescript-eslint/parser'),
  parserOptions: { ecmaVersion: 2022, sourceType: 'module', ecmaFeatures: { jsx: true } },
});

const bad = (code: string, filename = '/repo/src/app/Screen.tsx') => ({ code, filename, errors: 1 });

tester.run('no-frozen-button', rule, {
  valid: [
    "import Button from '@/components/common/button/Button'",
    "import IconButton from '@/components/common/button/IconButton'",
    "import type { ButtonProps } from '@/ds/ui/button'",
    "import { onBrandCloseButtonClass } from '@/ds/ui/button'",
    { code: "import { Button } from './button'", filename: '/repo/src/app/Screen.tsx' },
  ],
  invalid: [
    bad("import { Button } from '@/ds/ui/button'"),
    bad("import { Button as KitButton } from '@/ds/ui/button'"),
    bad("import { buttonVariants } from '@/ds/ui/button'"),
    bad("import { Button } from './button'", '/repo/src/ds/ui/dialog.tsx'),
    bad("import { Button } from '../ui/button'", '/repo/src/ds/patterns/row-action.tsx'),
    bad("import { WtButton } from '@app/modules/common/components/ui'"),
    bad("import ActionIconButton from '@app/modules/common/components/ui/ActionIconButton'"),
  ],
});
