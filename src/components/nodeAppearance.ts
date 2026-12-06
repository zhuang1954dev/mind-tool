import type { Size } from '../core/layout'
import type { MindNode } from '../core/model'
import { measureFormula } from './formula'

export const FONT_FAMILY =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang TC", "Microsoft JhengHei", sans-serif'
export const PADDING_X = 12
export const PADDING_Y = 6
export const BORDER = 1
export const MIN_TEXT_WIDTH = 24
export const FORMULA_GAP = 4

export function fontSizeOf(node: MindNode): number {
  return node.style.fontSize ?? (node.parentId === null ? 20 : 14)
}

export function paddingOf(node: MindNode): { x: number; y: number } {
  return node.style.shape === 'ellipse'
    ? { x: PADDING_X * 2, y: PADDING_Y + 4 }
    : { x: PADDING_X, y: PADDING_Y }
}

export function lineHeightOf(fontSize: number): number {
  return Math.round(fontSize * 1.4)
}

let context: CanvasRenderingContext2D | null = null

function textWidth(text: string, fontSize: number): number {
  context ??= document.createElement('canvas').getContext('2d')
  if (!context) return text.length * fontSize
  context.font = `${fontSize}px ${FONT_FAMILY}`
  return context.measureText(text).width
}

/** 文字區塊大小（不含留白）；只有公式沒有文字時為 0 */
export function measureText(node: MindNode, text: string = node.text): Size {
  const fontSize = fontSizeOf(node)
  if (text === '' && (node.formula || node.image)) return { width: 0, height: 0 }
  const lines = text.split('\n')
  const widest = Math.max(...lines.map((line) => textWidth(line, fontSize)))
  return { width: Math.ceil(Math.max(widest, MIN_TEXT_WIDTH)), height: lines.length * lineHeightOf(fontSize) }
}

export function measureNode(node: MindNode, text: string = node.text): Size {
  const padding = paddingOf(node)
  const content = measureText(node, text)
  if (node.formula) {
    const formula = measureFormula(node.formula, fontSizeOf(node))
    content.width = Math.max(content.width, formula.width)
    content.height += (content.height > 0 ? FORMULA_GAP : 0) + formula.height
  }
  if (node.image) {
    content.width = Math.max(content.width, node.image.width)
    content.height += (content.height > 0 ? FORMULA_GAP : 0) + node.image.height
  }
  return {
    width: content.width + (padding.x + BORDER) * 2,
    height: content.height + (padding.y + BORDER) * 2,
  }
}
