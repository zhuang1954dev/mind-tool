import type { NodeShape, NodeStyle } from './model'

const HEX_COLOR = /^#[0-9a-f]{6}$/i
const SHAPES: readonly NodeShape[] = ['rounded', 'rect', 'ellipse', 'underline']

const RGBA_COLOR = /^rgba\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(0|1|0?\.\d+|1\.0+)\s*\)$/i

function isRgba(value: string): boolean {
  const match = RGBA_COLOR.exec(value)
  return match !== null && match.slice(1, 4).every((channel) => Number(channel) <= 255)
}

const isColor = (value: unknown): value is string =>
  typeof value === 'string' && (HEX_COLOR.test(value) || isRgba(value))

/** 只保留合法的樣式欄位；不合法的欄位捨棄（回到預設樣式） */
export function sanitizeStyle(value: unknown): NodeStyle {
  if (typeof value !== 'object' || value === null) return {}
  const raw = value as Record<string, unknown>
  const style: NodeStyle = {}
  if (isColor(raw.background)) style.background = raw.background
  if (isColor(raw.color)) style.color = raw.color
  if (typeof raw.fontSize === 'number' && Number.isFinite(raw.fontSize) && raw.fontSize > 0) style.fontSize = raw.fontSize
  if (SHAPES.includes(raw.shape as NodeShape)) style.shape = raw.shape as NodeShape
  return style
}
