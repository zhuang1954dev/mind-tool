const HEX_COLOR = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i
const RGBA_COLOR = /^rgba\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(0|1|0?\.\d+|1\.0+)\s*\)$/i

/** 拆開的顏色：hex 為不透明的 `#rrggbb`，alpha 為 0～1 */
export interface ColorParts {
  hex: string
  alpha: number
}

const toHex = (channel: number) => channel.toString(16).padStart(2, '0')

/** `#rrggbb` 或 `rgba(r, g, b, a)` 拆成顏色與透明度；不合法時回傳 null */
export function parseColor(value: string): ColorParts | null {
  const hex = HEX_COLOR.exec(value)
  if (hex) return { hex: value.toLowerCase(), alpha: 1 }
  const rgba = RGBA_COLOR.exec(value)
  if (!rgba) return null
  const channels = rgba.slice(1, 4).map(Number)
  if (channels.some((c) => c > 255)) return null
  return { hex: `#${channels.map(toHex).join('')}`, alpha: Number(rgba[4]) }
}

export const isColor = (value: unknown): value is string => typeof value === 'string' && parseColor(value) !== null

/** 組回顏色值：透明度 100% 為 `#rrggbb`，其餘為 `rgba(r, g, b, a)`（a 取到小數兩位） */
export function formatColor({ hex, alpha }: ColorParts): string {
  const match = HEX_COLOR.exec(hex)
  if (!match) throw new Error(`不是 #rrggbb：${hex}`)
  const a = Math.round(Math.min(1, Math.max(0, alpha)) * 100) / 100
  if (a === 1) return hex.toLowerCase()
  const [r, g, b] = match.slice(1, 4).map((c) => parseInt(c, 16))
  return `rgba(${r}, ${g}, ${b}, ${a})`
}
