/** A colour as a colour square and hue slider edit it: hue 0–360, saturation and brightness 0–1. */
export interface Hsv {
  h: number
  s: number
  v: number
}

/** Reads a `#RRGGBB` hex. */
export function hexToHsv(hex: string): Hsv {
  const n = Number.parseInt(hex.slice(1), 16)
  const r = ((n >> 16) & 255) / 255
  const g = ((n >> 8) & 255) / 255
  const b = (n & 255) / 255
  const max = Math.max(r, g, b)
  const range = max - Math.min(r, g, b)
  const sector =
    range === 0 ? 0 : max === r ? ((g - b) / range + 6) % 6 : max === g ? (b - r) / range + 2 : (r - g) / range + 4
  return { h: sector * 60, s: max === 0 ? 0 : range / max, v: max }
}

/** Writes an upper-case `#RRGGBB` hex. */
export function hsvToHex({ h, s, v }: Hsv): string {
  const channel = (n: number) => {
    const k = (n + h / 60) % 6
    return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))))
  }
  return `#${[5, 3, 1].map((n) => channel(n).toString(16).padStart(2, "0")).join("")}`.toUpperCase()
}
