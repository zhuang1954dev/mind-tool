import { isColor } from './color'
import type { NodeShape, NodeStyle } from './model'

const SHAPES: readonly NodeShape[] = ['rounded', 'rect', 'ellipse', 'underline']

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
