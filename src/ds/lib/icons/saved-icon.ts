/**
 * A saved icon (a DB column, persisted config) is one string: `kt:<name>` for a registry name,
 * `lucide:<name>` for any Lucide icon, or an `https://` picture URL (Iconify, S3).
 * A value with neither is a bare registry name, as call sites already pass it.
 */
export enum SavedIconPrefix {
  KT = 'kt:',
  LUCIDE = 'lucide:',
}

const IMAGE_URL = /^https?:\/\//i
const HEX_COLOR = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i

export const isImageUrl = (value: string): boolean => IMAGE_URL.test(value)

export interface ParsedLucideIcon {
  name: string
  color?: string
}

export const parseLucideIcon = (value: string): ParsedLucideIcon | null => {
  if (!value.startsWith(SavedIconPrefix.LUCIDE)) return null

  const [name, query = ''] = value.slice(SavedIconPrefix.LUCIDE.length).split('?', 2)
  const color = new URLSearchParams(query).get('color')
  return {
    name,
    color: color && HEX_COLOR.test(color) ? color : undefined,
  }
}

export const encodeLucideIcon = (name: string, color?: string): string =>
  `${SavedIconPrefix.LUCIDE}${name}${color && HEX_COLOR.test(color) ? `?color=${encodeURIComponent(color)}` : ''}`
