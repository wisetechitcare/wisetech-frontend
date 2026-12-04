import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { EXEMPT, exemptFromElementRules, exemptKitFromUtility, isLegacyStylesheet, kitClassNames, legacyHelperClassNames } from './postcss-kit-exemption';

const decl = (prop: string, important = true) => ({ type: 'decl' as const, prop, important });
const rule = (selectors: string[], nodes = [decl('padding-left'), decl('padding-right')], parent?: { type: string; name: string }) =>
  ({ type: 'rule' as const, selectors, nodes, parent });
const KIT = new Set(['px-4', 'bg-white', 'border', 'text-white']);

describe('Bootstrap utilities the kit also uses skip kit elements', () => {
  test('a colliding single-class !important utility gets the zero-specificity exemption', () => {
    const r = rule(['.px-4']);
    expect(exemptKitFromUtility(r, KIT)).toBe(true);
    expect(r.selectors).toEqual([`.px-4${EXEMPT}`]);
  });

  test('a Metronic helper utility counts even without !important (kit shadow-lg beat by .shadow-lg)', () => {
    const r = rule(['.shadow-lg'], [decl('box-shadow', false)]);
    expect(exemptKitFromUtility(r, new Set(['shadow-lg']), new Set(['shadow-lg']))).toBe(true);
    expect(r.selectors).toEqual([`.shadow-lg${EXEMPT}`]);
  });

  test('a non-!important rule that is not a helper (a component rule) is left alone', () => {
    const r = rule(['.card'], [decl('display', false)]);
    expect(exemptKitFromUtility(r, new Set(['card']), new Set(['shadow-lg']))).toBe(false);
    expect(r.selectors).toEqual(['.card']);
  });

  test('helper class names are read from the Metronic helpers folder', () => {
    const names = legacyHelperClassNames(path.resolve(__dirname, '../src/_metronic/assets/sass/core/components/helpers'));
    expect(names.has('shadow-lg')).toBe(true);
    expect(names.has('shadow-sm')).toBe(true);
    expect(names.has('card')).toBe(false);
  });

  test('custom properties alongside !important declarations still count as a utility', () => {
    const r = rule(['.bg-white'], [decl('--bs-bg-opacity', false), decl('background-color')]);
    expect(exemptKitFromUtility(r, KIT)).toBe(true);
  });

  test('Bootstrap-only layout classes keep applying to kit buttons (w-100, d-none, me-2)', () => {
    for (const name of ['.w-100', '.d-none', '.me-2']) {
      const r = rule([name]);
      expect(exemptKitFromUtility(r, KIT)).toBe(false);
      expect(r.selectors).toEqual([name]);
    }
  });

  test('in a grouped rule only the colliding selector is exempted', () => {
    const r = rule(['.px-4', '.ps-4']);
    exemptKitFromUtility(r, KIT);
    expect(r.selectors).toEqual([`.px-4${EXEMPT}`, '.ps-4']);
  });

  test.each([
    ['component rules (not all !important)', rule(['.border'], [decl('padding', false)])],
    ['compound selectors', rule(['.btn.btn-primary'])],
    ['descendant selectors', rule(['.modal .px-4'])],
    ['element selectors', rule(['button'])],
    ['pseudo-class selectors', rule(['.bg-white:hover'])],
    ['keyframe steps', rule(['.border'], undefined, { type: 'atrule', name: 'keyframes' })],
  ])('leaves %s alone', (_label, r) => {
    const before = [...r.selectors];
    expect(exemptKitFromUtility(r, KIT)).toBe(false);
    expect(r.selectors).toEqual(before);
  });

  test('only Metronic and Amplify UI stylesheets are rewritten', () => {
    expect(isLegacyStylesheet('C:/repo/src/_metronic/assets/sass/style.scss')).toBe(true);
    expect(isLegacyStylesheet(['C:', 'repo', 'src', '_metronic', 'a.scss'].join(String.fromCharCode(92)))).toBe(true);
    expect(isLegacyStylesheet('C:/repo/src/main.css')).toBe(false);
    expect(isLegacyStylesheet(undefined)).toBe(false);
    expect(isLegacyStylesheet('C:/repo/node_modules/.pnpm/@aws-amplify+ui@6/node_modules/@aws-amplify/ui/dist/styles.css')).toBe(true);
    expect(isLegacyStylesheet('C:/repo/node_modules/sonner/dist/styles.css')).toBe(false);
  });

  test('the kit class set is read from the kit source (button classes, not prefixed ones)', () => {
    const names = kitClassNames(path.resolve(__dirname, '../src/ds'));
    expect(names.has('px-4')).toBe(true);
    expect(names.has('bg-white')).toBe(true);
    expect(names.has('w-100')).toBe(false);
    expect([...names].some((n) => n.includes(':'))).toBe(false);
  });
});

describe('Bootstrap element rules skip artwork and the kit', () => {
  const STEP_ASIDE = ':not(:where([data-artwork] *, [data-slot], [data-slot] *))';

  test('the shield covers kit elements AND everything inside them', () => {
    expect(EXEMPT).toBe(':not(:where([data-slot], [data-slot] *))');
  });

  test('bare element selectors step aside; the rest of a grouped rule is untouched', () => {
    const r = rule(['h3', '.h3'], [decl('font-size', false)]);
    expect(exemptFromElementRules(r)).toBe(true);
    expect(r.selectors).toEqual([`h3${STEP_ASIDE}`, '.h3']);
  });

  test('Reboot tag/attribute rules step aside too (the hand cursor on kit buttons)', () => {
    const r = rule(['button:not(:disabled)', '[type="button"]:not(:disabled)', '[role="button"]', 'a:hover'], [decl('cursor', false)]);
    expect(exemptFromElementRules(r)).toBe(true);
    expect(r.selectors).toEqual([
      `button:not(:disabled)${STEP_ASIDE}`,
      `[type="button"]:not(:disabled)${STEP_ASIDE}`,
      `[role="button"]${STEP_ASIDE}`,
      `a:hover${STEP_ASIDE}`,
    ]);
  });

  test('tag-only rules with combinators step aside on their subject (Reboot `kbd kbd` stripped Kbd Group padding)', () => {
    const r = rule(['kbd kbd', 'ol ol', 'ul > li', 'pre code'], [decl('padding', false)]);
    expect(exemptFromElementRules(r)).toBe(true);
    expect(r.selectors).toEqual([`kbd kbd${STEP_ASIDE}`, `ol ol${STEP_ASIDE}`, `ul > li${STEP_ASIDE}`, `pre code${STEP_ASIDE}`]);
  });

  test.each([
    ['classes', rule(['.border'])],
    ['tag plus class', rule(['label.rating-label'])],
    ['combinators with a class', rule(['.menu a', 'ul .active', 'ul > li.nav'])],
    ['pseudo-elements', rule(['::selection', 'input::placeholder'])],
    ['pseudo-class only', rule([':root'])],
    ['keyframe steps', rule(['from', 'to'], undefined, { type: 'atrule', name: 'keyframes' })],
  ])('leaves %s alone', (_label, r) => {
    const before = [...r.selectors];
    expect(exemptFromElementRules(r)).toBe(false);
    expect(r.selectors).toEqual(before);
  });
});
