import { describe, expect, it } from "vitest"

import { applyMaskedEdit, maskText } from "./mask"

describe("maskText", () => {
  it("draws one * per character", () => {
    expect(maskText("a1b2")).toBe("****")
    expect(maskText("")).toBe("")
  })
})

// [edit, value, display after the edit, selectionStart before it, caret after it, expected value]
const EDITS: [string, string, string, number, number, string][] = [
  ["types at the end", "ab", "**c", 2, 3, "abc"],
  ["types at the start", "ab", "x**", 0, 1, "xab"],
  ["types in the middle", "abcd", "**x**", 2, 3, "abxcd"],
  ["replaces one selected character", "abcd", "*z**", 1, 2, "azcd"],
  ["Backspace in the middle", "abcd", "***", 2, 1, "acd"],
  ["Backspace at the start changes nothing", "abcd", "****", 0, 0, "abcd"],
  ["Delete in the middle", "abcd", "***", 2, 2, "abd"],
  ["Delete at the end changes nothing", "abcd", "****", 4, 4, "abcd"],
  ["Backspace over a selection", "abcd", "**", 1, 1, "ad"],
  ["Ctrl+Backspace over everything", "abcd", "", 4, 0, ""],
  ["pastes over everything", "abcd", "xy", 0, 2, "xy"],
  ["pastes several characters in the middle", "abcd", "**12345**", 2, 7, "ab12345cd"],
  ["pastes into an empty value", "", "aabb-ccdd", 0, 9, "aabb-ccdd"],
  ["deletes from an empty value", "", "", 0, 0, ""],
  ["types * at the start", "ab", "***", 0, 1, "*ab"],
  ["types * at the end", "ab", "***", 2, 3, "ab*"],
  ["replaces a selection with *", "abcd", "***", 1, 2, "a*d"],
  ["replaces a selection with text starting with *", "abcd", "**x*", 1, 3, "a*xd"],
  ["deletes a * the secret contains", "a*b", "**", 2, 1, "ab"],
  ["pastes special characters", "", "!@#$%^&*()", 0, 10, "!@#$%^&*()"],
]

describe("applyMaskedEdit", () => {
  it.each(EDITS)("%s", (_edit, value, display, selectionStart, caret, expected) => {
    expect(applyMaskedEdit(value, display, selectionStart, caret)).toBe(expected)
  })
})
