// @vitest-environment jsdom
import { beforeEach, expect, it } from 'vitest';

import { clearReturnPath, keepReturnPath, readReturnPath } from './returnPath';

beforeEach(() => sessionStorage.clear());

it.each(['/purchase/items/0b9f3c1e-item', '/purchase/items/0b9f3c1e-item/overview'])('keeps %s until it is cleared', (path) => {
  keepReturnPath(path);
  expect(readReturnPath()).toBe(path);
  clearReturnPath();
  expect(readReturnPath()).toBeUndefined();
});

it.each(['/finance', '/purchase/items', '//evil.test/purchase/items/1', 'https://evil.test/purchase/items/1', '/purchase/items/../../x'])(
  'ignores %s, kept or put there by something else', (path) => {
    keepReturnPath(path);
    expect(sessionStorage.length).toBe(0);
    sessionStorage.setItem('returnPath', path);
    expect(readReturnPath()).toBeUndefined();
  });
