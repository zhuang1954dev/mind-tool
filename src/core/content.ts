import type { Segment } from './model'

export function textContent(text: string): Segment[] {
  return text ? [{ type: 'text', text }] : []
}

/** 合併相鄰文字、移除空文字 */
export function normalizeContent(content: Segment[]): Segment[] {
  const result: Segment[] = []
  for (const segment of content) {
    if (segment.type === 'text') {
      if (segment.text === '') continue
      const last = result[result.length - 1]
      if (last?.type === 'text') {
        result[result.length - 1] = { type: 'text', text: last.text + segment.text }
        continue
      }
    }
    result.push({ ...segment })
  }
  return result
}

function segmentEquals(a: Segment, b: Segment): boolean {
  switch (a.type) {
    case 'text':
      return b.type === 'text' && a.text === b.text
    case 'formula':
      return b.type === 'formula' && a.latex === b.latex
    case 'image':
      return b.type === 'image' && a.assetId === b.assetId && a.width === b.width && a.height === b.height
  }
}

export function contentEquals(a: Segment[], b: Segment[]): boolean {
  return a.length === b.length && a.every((segment, i) => segmentEquals(segment, b[i]))
}

/** 純文字表示：公式以 $latex$、圖片以 [圖片] 表示 */
export function plainText(content: Segment[]): string {
  return content
    .map((segment) => {
      switch (segment.type) {
        case 'text':
          return segment.text
        case 'formula':
          return `$${segment.latex}$`
        case 'image':
          return '[圖片]'
      }
    })
    .join('')
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

export function isSegment(value: unknown): value is Segment {
  if (!isObject(value)) return false
  switch (value.type) {
    case 'text':
      return typeof value.text === 'string'
    case 'formula':
      return typeof value.latex === 'string'
    case 'image':
      return typeof value.assetId === 'string' && typeof value.width === 'number' && typeof value.height === 'number'
    default:
      return false
  }
}

/** 檔案中的備註欄位：沒有，或是格式正確的內容 */
export const isNoteField = (value: unknown): boolean =>
  value === undefined || (Array.isArray(value) && value.every(isSegment))
