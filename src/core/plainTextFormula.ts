import { normalizeContent } from './content'
import type { Segment } from './model'

const PAIRS: [string, string][] = [
  ['$$', '$$'],
  ['\\[', '\\]'],
  ['\\(', '\\)'],
]

const isSpace = (c: string | undefined) => c === undefined || /\s/.test(c)
const isDigit = (c: string | undefined) => c !== undefined && /[0-9]/.test(c)

/** 找單一 $ 的結尾：前一字不是空白、後一字不是數字；不跨行 */
function findInlineEnd(text: string, from: number): number {
  for (let j = from; j < text.length; j++) {
    const c = text[j]
    if (c === '\n') return -1
    if (c === '\\') {
      j++
      continue
    }
    if (c === '$' && !isSpace(text[j - 1]) && !isDigit(text[j + 1])) return j
  }
  return -1
}

/**
 * 純文字轉內容：$...$、$$...$$、\(...\)、\[...\] 成為公式。
 * $ 後接空白或結尾 $ 後接數字不視為公式；\$ 為錢號。
 */
export function parseFormulaText(text: string): Segment[] {
  const segments: Segment[] = []
  let buffer = ''
  const flush = () => {
    if (buffer) segments.push({ type: 'text', text: buffer })
    buffer = ''
  }
  const pushFormula = (latex: string) => {
    flush()
    segments.push({ type: 'formula', latex })
  }

  let i = 0
  outer: while (i < text.length) {
    if (text.startsWith('\\$', i)) {
      buffer += '$'
      i += 2
      continue
    }
    for (const [open, close] of PAIRS) {
      if (!text.startsWith(open, i)) continue
      const end = text.indexOf(close, i + open.length)
      const latex = end < 0 ? '' : text.slice(i + open.length, end).trim()
      if (latex) {
        pushFormula(latex)
        i = end + close.length
        continue outer
      }
    }
    if (text[i] === '$' && !isSpace(text[i + 1])) {
      const end = findInlineEnd(text, i + 1)
      if (end > i + 1) {
        pushFormula(text.slice(i + 1, end))
        i = end + 1
        continue
      }
    }
    buffer += text[i]
    i++
  }
  flush()
  return normalizeContent(segments)
}
