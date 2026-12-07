import type { Size } from '../core/layout'
import type { MindNode, Segment } from '../core/model'
import { contentToHtml } from './contentDom'

export const FONT_FAMILY =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang TC", "Microsoft JhengHei", sans-serif'
export const PADDING_X = 12
export const PADDING_Y = 6
export const BORDER = 1
export const MIN_TEXT_WIDTH = 24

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

const cache = new Map<string, Size>()
let probe: HTMLDivElement | null = null

/** 以隱藏元素實際排版量測內容大小（不含留白），結果快取；formatted 時依行內 Markdown 顯示量測 */
export function measureContent(content: Segment[], fontSize: number, formatted = true): Size {
  const key = `${fontSize}|${formatted}|${JSON.stringify(content)}`
  const cached = cache.get(key)
  if (cached) return cached
  if (!probe) {
    probe = document.createElement('div')
    probe.className = 'mind-content-probe'
    probe.style.cssText = `position:absolute;left:-10000px;top:0;visibility:hidden;display:inline-block;white-space:pre;font-family:${FONT_FAMILY}`
    document.body.appendChild(probe)
  }
  probe.style.fontSize = `${fontSize}px`
  probe.style.lineHeight = `${lineHeightOf(fontSize)}px`
  probe.innerHTML = contentToHtml(content, { filler: true, formatted })
  const rect = probe.getBoundingClientRect()
  const size = {
    width: Math.max(Math.ceil(rect.width), MIN_TEXT_WIDTH),
    height: Math.max(Math.ceil(rect.height), lineHeightOf(fontSize)),
  }
  cache.set(key, size)
  return size
}

/** 字型載入後量測結果會改變 */
export function clearMeasureCache() {
  cache.clear()
}

/** 節點大小；編輯器量測原始文字時 formatted 為 false */
export function measureNode(node: MindNode, content: Segment[] = node.content, formatted = true): Size {
  const padding = paddingOf(node)
  const size = measureContent(content, fontSizeOf(node), formatted)
  return {
    width: size.width + (padding.x + BORDER) * 2,
    height: size.height + (padding.y + BORDER) * 2,
  }
}
