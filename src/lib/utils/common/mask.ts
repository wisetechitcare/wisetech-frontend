/** How every masked field draws a hidden character: OTP / PIN slots and Secret Field. */
export const MASK_CHAR = "*";

export function maskText(text: string): string {
  return MASK_CHAR.repeat(text.length);
}

/**
 * The real value after the browser edits an input that shows `maskText(value)`.
 * `selectionStart` is read just before the edit (in `beforeinput`); `display` and `caret` right after it.
 * Every edit replaces one range of the old text with `display.slice(editStart, caret)`. The range starts at the
 * earlier of the two positions (Backspace leaves the caret left of where it was), and everything after the caret
 * is untouched old text, which fixes where the range ended.
 */
export function applyMaskedEdit(
  value: string,
  display: string,
  selectionStart: number,
  caret: number,
): string {
  const editStart = Math.min(selectionStart, caret);
  const editEnd = value.length - (display.length - caret);
  return value.slice(0, editStart) + display.slice(editStart, caret) + value.slice(editEnd);
}
