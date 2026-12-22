import { describe, expect, it } from "vitest"

import { hexToHsv, hsvToHex } from "./color"

describe("hsv colour", () => {
  it("gives back the hex it read", () => {
    for (const hex of ["#000000", "#FFFFFF", "#FF0000", "#1E3A8A", "#6E5DC6", "#8C6A00", "#0E7490", "#44546F"]) {
      expect(hsvToHex(hexToHsv(hex))).toBe(hex)
    }
  })

  it("reads hue, saturation and brightness", () => {
    expect(hexToHsv("#FF0000")).toEqual({ h: 0, s: 1, v: 1 })
    expect(hexToHsv("#00FF00").h).toBe(120)
    expect(hsvToHex({ h: 240, s: 1, v: 1 })).toBe("#0000FF")
    expect(hsvToHex({ h: 360, s: 1, v: 1 })).toBe("#FF0000")
  })
})
