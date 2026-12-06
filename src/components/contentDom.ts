import { normalizeContent } from '../core/content'
import type { Segment } from '../core/model'
import { renderFormula } from './formula'

export const ZERO_WIDTH_SPACE = '​'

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

/** 節點內容中的位置：第 segment 個片段的第 offset 個字；公式／圖片 offset 0 為前、1 為後 */
export interface ContentPos {
  segment: number
  offset: number
}

function rangeFromPoint(x: number, y: number): Range | null {
  if (document.caretRangeFromPoint) return document.caretRangeFromPoint(x, y)
  const position = document.caretPositionFromPoint?.(x, y)
  if (!position) return null
  const range = document.createRange()
  range.setStart(position.offsetNode, position.offset)
  return range
}

/** 點擊位置對應到節點內容（NodeContent 每個片段是節點的一個子元素） */
export function contentPosAt(el: HTMLElement, x: number, y: number): ContentPos | null {
  const range = rangeFromPoint(x, y)
  if (!range || !el.contains(range.startContainer)) return null
  const children = Array.from(el.childNodes)
  if (range.startContainer === el) return { segment: range.startOffset, offset: 0 }
  let child: Node = range.startContainer
  while (child.parentNode !== el) child = child.parentNode!
  const segment = children.indexOf(child as ChildNode)
  if (child instanceof Text) return { segment, offset: range.startOffset }
  const rect = (child as Element).getBoundingClientRect()
  return { segment, offset: x > rect.left + rect.width / 2 ? 1 : 0 }
}

/** 編輯器中第 units 個位置（每字、每張圖片、每個換行算 1；零寬字元不算） */
export function rangeAtUnits(root: HTMLElement, units: number): Range {
  const range = document.createRange()
  let remaining = units
  const walk = (node: Node): boolean => {
    if (node instanceof Text) {
      for (let i = 0; i < node.data.length; i++) {
        if (node.data[i] === ZERO_WIDTH_SPACE) continue
        if (remaining === 0) {
          range.setStart(node, i)
          return true
        }
        remaining--
      }
      if (remaining === 0) {
        range.setStart(node, node.data.length)
        return true
      }
      return false
    }
    if (!(node instanceof HTMLElement)) return false
    if (node.dataset.assetId !== undefined || node.tagName === 'BR') {
      if (remaining === 0) {
        range.setStartBefore(node)
        return true
      }
      remaining--
      return false
    }
    return Array.from(node.childNodes).some(walk)
  }
  if (!Array.from(root.childNodes).some(walk)) {
    range.selectNodeContents(root)
    range.collapse(false)
  }
  range.collapse(true)
  return range
}
