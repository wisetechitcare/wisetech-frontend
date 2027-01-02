const KEY = 'returnPath';
/** A product's page, which its printed QR code opens, with or without the open tab. Only this, so that the kept path can never lead elsewhere. */
const ITEM_PAGE = /^\/purchase\/items\/[\w-]+(\/[a-z]+)?$/;

/** Kept while someone signs in. Any other page is not: after sign-in they start at home. */
export function keepReturnPath(pathname: string) {
  if (ITEM_PAGE.test(pathname)) sessionStorage.setItem(KEY, pathname);
}

export function readReturnPath(): string | undefined {
  const path = sessionStorage.getItem(KEY);
  return path && ITEM_PAGE.test(path) ? path : undefined;
}

export const clearReturnPath = () => sessionStorage.removeItem(KEY);
