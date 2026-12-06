import { normalizeContent } from '../core/content'
import type { Segment } from '../core/model'
import { parseFormulaText } from '../core/plainTextFormula'

const TEX = 'annotation[encoding="application/x-tex"]'
const BLOCK = /^(P|DIV|LI|H[1-6]|TR|BLOCKQUOTE|PRE|UL|OL|TABLE|SECTION|ARTICLE)$/

/** 網頁 HTML：有 application/x-tex 標註的公式還原為公式，其餘只取文字 */
function htmlSegments(html: string): Segment[] {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const segments: Segment[] = []
  let buffer = ''
  const flush = () => {
    segments.push(...parseFormulaText(buffer))
    buffer = ''
  }
  const newline = () => {
    if (buffer && !buffer.endsWith('\n')) buffer += '\n'
  }
  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      buffer += (node.textContent ?? '').replace(/[ \t\r\n]+/g, ' ')
      return
    }
    if (!(node instanceof Element) || /^(SCRIPT|STYLE)$/.test(node.tagName)) return
    if (node.classList.contains('katex') || node.tagName.toUpperCase() === 'MATH') {
      const latex = node.querySelector(TEX)?.textContent?.trim()
      if (latex) {
        flush()
        segments.push({ type: 'formula', latex })
        return
      }
    }
    if (node.tagName === 'BR') {
      buffer += '\n'
      return
    }
    const block = BLOCK.test(node.tagName)
    if (block) newline()
    node.childNodes.forEach(walk)
    if (block) newline()
  }
  doc.body.childNodes.forEach(walk)
  flush()
  const result = normalizeContent(segments)
  const first = result[0]
  if (first?.type === 'text') first.text = first.text.trimStart()
  const last = result[result.length - 1]
  if (last?.type === 'text') last.text = last.text.trimEnd()
  return normalizeContent(result)
}

/** 剪貼簿文字轉內容：網頁公式優先，其次純文字公式寫法 */
export function clipboardSegments(data: DataTransfer): Segment[] {
  const html = data.getData('text/html')
  if (html.includes('application/x-tex')) return htmlSegments(html)
  return parseFormulaText(data.getData('text/plain'))
}
