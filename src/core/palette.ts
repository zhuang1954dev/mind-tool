import { isColor } from './color'

/** 淺色組給背景色用；深色組給文字、框線、關聯線、標籤用 */
export type PaletteGroup = 'light' | 'dark'

export const PALETTE_SIZE = 8

/** 色票：兩組各 8 色，跟著帳號跨裝置同步 */
export interface Palette {
  light: string[]
  dark: string[]
  updatedAt: number
}

export const DEFAULT_PALETTE: Palette = {
  light: ['#ffffff', '#fed7d7', '#feebc8', '#fefcbf', '#c6f6d5', '#bee3f8', '#e9d8fd', '#2d3748'],
  dark: ['#1a202c', '#e53e3e', '#dd6b20', '#b7791f', '#38a169', '#3182ce', '#805ad5', '#ffffff'],
  updatedAt: 0,
}

/** 替換一組中的第 index 個顏色；顏色不合法或位置超出範圍時不變 */
export function setPaletteColor(palette: Palette, group: PaletteGroup, index: number, color: string, now: number): Palette {
  if (!isColor(color) || index < 0 || index >= PALETTE_SIZE || palette[group][index] === color) return palette
  const colors = palette[group].map((c, i) => (i === index ? color : c))
  return { ...palette, [group]: colors, updatedAt: now }
}

/** 兩組都還原成預設色 */
export function resetPalette(now: number): Palette {
  return { ...DEFAULT_PALETTE, updatedAt: now }
}

export function isDefaultPalette(palette: Palette): boolean {
  return (['light', 'dark'] as const).every((g) => palette[g].every((c, i) => c === DEFAULT_PALETTE[g][i]))
}

/** 驗證外部資料（雲端、本機）；任一組不是 8 個合法顏色就回傳 undefined */
export function parsePalette(value: unknown): Palette | undefined {
  if (typeof value !== 'object' || value === null) return undefined
  const { light, dark, updatedAt } = value as Record<string, unknown>
  if (typeof updatedAt !== 'number' || !Number.isFinite(updatedAt)) return undefined
  const valid = (colors: unknown): colors is string[] =>
    Array.isArray(colors) && colors.length === PALETTE_SIZE && colors.every(isColor)
  if (!valid(light) || !valid(dark)) return undefined
  return { light: [...light], dark: [...dark], updatedAt }
}
