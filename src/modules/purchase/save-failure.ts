import type { CreateItemBody } from '@/services/purchase';

import { ItemType, type ItemFormValues } from './item-form';

interface Problem {
  path: string;
  message: string;
}

export interface SaveFailure {
  /** For the toast. Empty when the app's sign-out answers instead. */
  message: string;
  /** To set on the form, by field path. */
  problems: Problem[];
  /** An earlier save under this key succeeded, and its answer never arrived. */
  alreadySaved: boolean;
  /** Someone changed or deleted the item since it was opened. */
  conflict: boolean;
}

const KEPT = 'Your entries are kept.';
export const UNKNOWN_FAILURE = `Couldn’t save the item. ${KEPT} Try again.`;
const ALREADY_SAVED =
  'This item may already be saved. Look at the similar items shown under the name before saving again.';

const UNAVAILABLE = `Saving is unavailable right now. ${KEPT} Try again in a moment.`;
export const BY_STATUS: Record<number, string> = {
  403: `You don’t have permission to save items. ${KEPT}`,
  429: `Too many requests. ${KEPT} Wait a minute and try again.`,
  // 502 and 504 are the proxy's answer when the service is down or slow.
  502: UNAVAILABLE,
  503: UNAVAILABLE,
  504: UNAVAILABLE,
};
export const NO_ANSWER = `Couldn’t reach the server. ${KEPT} Try again.`;

/** The fields that can show an error. */
const SHOWN = new Set([
  'category', 'subCategory', 'name', 'brand', 'size', 'finish', 'code', 'taxCode', 'description', 'unit',
  'otherUnits', 'purchaseUnit', 'taxTreatment', 'gstRate', 'rate', 'minStock', 'tdsWorkType', 'suppliers',
  'preferredSupplier', 'barcode', 'image',
]);
const SUPPLIER_ROW = /^supplierDetails\.(\d+)(?:\.(\w+))?$/;

/** `supplierDetails.N` counts in the array that was sent, so the supplier is found by its id. */
function onForm({ path, message }: Problem, body: CreateItemBody, values: ItemFormValues): Problem {
  const row = SUPPLIER_ROW.exec(path);
  if (!row) return { path, message };
  const id = body.suppliers?.[Number(row[1])]?.id;
  const index = values.supplierDetails.findIndex((detail) => detail.supplierId === id);
  if (row[2] && index >= 0 && values.type === ItemType.MATERIAL) {
    return { path: `supplierDetails.${index}.${row[2]}`, message };
  }
  const name = values.supplierDetails[index]?.name;
  return { path: 'suppliers', message: name ? `${name}: ${message}` : message };
}

interface ErrorReply {
  response?: {
    status: number;
    data?: { validationError?: Problem[]; field?: string; message?: string };
  };
}

export function readSaveFailure(error: unknown, body: CreateItemBody, values: ItemFormValues): SaveFailure {
  const { response } = (error ?? {}) as ErrorReply;
  const failure = (message: string, problems: Problem[] = [], alreadySaved = false) =>
    ({ message, problems, alreadySaved, conflict: false });

  if (!response) return failure(NO_ANSWER);
  const { status, data } = response;
  if (status === 401) return failure('');
  if (status === 409 && data?.field && data.message) {
    if (data.field === 'version') return { ...failure(data.message), conflict: true };
    return failure(data.message, [{ path: data.field, message: data.message }]);
  }
  if (status === 422 && data?.validationError?.length) {
    if (data.validationError.some((problem) => problem.path === 'idempotencyKey')) {
      return failure(ALREADY_SAVED, [], true);
    }
    const found = new Map<string, string>();
    const unshown: string[] = [];
    data.validationError.forEach((problem) => {
      const { path, message } = onForm(problem, body, values);
      const field = path.split('.')[0];
      if (!SHOWN.has(field) && field !== 'supplierDetails') unshown.push(message);
      else found.set(path, found.has(path) ? `${found.get(path)}. ${message}` : message);
    });
    const problems = Array.from(found, ([path, message]) => ({ path, message }));
    return failure(unshown.join('. ') || `Check the highlighted fields. ${KEPT}`, problems);
  }
  return failure(BY_STATUS[status] ?? UNKNOWN_FAILURE);
}

/** Of opening, deleting or restoring an item, or changing its suppliers. `isFinal`: trying the same again cannot help. */
export function readActionFailure(error: unknown, action: string) {
  const { response } = (error ?? {}) as ErrorReply;
  if (!response) return { message: 'Couldn’t reach the server. Try again.', isFinal: false };
  const { status, data } = response;
  // The app's sign-out answers instead.
  if (status === 401) return { message: '', isFinal: true };
  if (status === 403) return { message: `You don’t have permission to ${action} items.`, isFinal: true };
  if ((status === 404 || status === 409) && data?.message) return { message: data.message, isFinal: true };
  if (status === 422 && data?.validationError?.length) {
    return { message: data.validationError.map((problem) => problem.message).join('. '), isFinal: true };
  }
  return { message: `Couldn’t ${action} the item. Try again in a moment.`, isFinal: false };
}
