import { normalizeContent } from '../core/content'
import type { Segment } from '../core/model'
import { renderFormula } from './formula'

const ZERO_WIDTH_SPACE = '​'

function escapeHtml(text: string): string {
  return text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
}

/** 結尾是換行時需要補一個零寬字元，最後一行才有高度 */
export function needsTrailingFiller(content: Segment[]): boolean {
  const last = content[content.length - 1]
  return last?.type === 'text' && last.text.endsWith('\n')
}

/** 內容轉 HTML（量測與編輯器使用）；公式與圖片為不可編輯的區塊 */
export function contentToHtml(content: Segment[], { filler = false } = {}): string {
  const html = content
    .map((segment) => {
      switch (segment.type) {
        case 'text':
          return escapeHtml(segment.text)
        case 'formula':
          return `<span class="mind-formula" contenteditable="false" data-latex="${escapeHtml(segment.latex)}">${renderFormula(segment.latex)}</span>`
        case 'image':
          return `<span class="mind-image" contenteditable="false" data-asset-id="${escapeHtml(segment.assetId)}" data-width="${segment.width}" data-height="${segment.height}" style="width:${segment.width}px;height:${segment.height}px"></span>`
      }
    })
    .join('')
  return filler && needsTrailingFiller(content) ? html + ZERO_WIDTH_SPACE : html
}

/** 從編輯器 DOM 讀回內容 */
export function contentFromDom(root: Node): Segment[] {
  const segments: Segment[] = []
  const pushText = (text: string) => {
    const clean = text.replaceAll(ZERO_WIDTH_SPACE, '')
    if (clean) segments.push({ type: 'text', text: clean })
  }
  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      pushText(node.textContent ?? '')
      return
    }
    if (!(node instanceof HTMLElement)) return
    const { latex, assetId, width, height } = node.dataset
    if (latex !== undefined) {
      segments.push({ type: 'formula', latex })
      return
    }
    if (assetId !== undefined) {
      segments.push({ type: 'image', assetId, width: Number(width), height: Number(height) })
      return
    }
    if (node.tagName === 'BR') {
      // 最後一個 <br> 是瀏覽器為了顯示空行補上的佔位元素
      if (node !== root.lastChild) pushText('\n')
      return
    }
    if ((node.tagName === 'DIV' || node.tagName === 'P') && segments.length > 0) pushText('\n')
    node.childNodes.forEach(walk)
  }
  root.childNodes.forEach(walk)
  return normalizeContent(segments)
}
