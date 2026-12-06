import { contentEquals, normalizeContent } from './content'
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

type Token = { kind: 'text'; text: string } | { kind: 'formula'; latex: string; start: number; end: number }

/** 掃描純文字，公式附原始碼範圍 [start, end) */
function scanFormulaText(text: string): Token[] {
  const tokens: Token[] = []
  let i = 0
  outer: while (i < text.length) {
    if (text.startsWith('\\$', i)) {
      tokens.push({ kind: 'text', text: '$' })
      i += 2
      continue
    }
    for (const [open, close] of PAIRS) {
      if (!text.startsWith(open, i)) continue
      const end = text.indexOf(close, i + open.length)
      const latex = end < 0 ? '' : text.slice(i + open.length, end).trim()
      if (latex) {
        tokens.push({ kind: 'formula', latex, start: i, end: end + close.length })
        i = end + close.length
        continue outer
      }
    }
    if (text[i] === '$' && !isSpace(text[i + 1])) {
      const end = findInlineEnd(text, i + 1)
      if (end > i + 1) {
        tokens.push({ kind: 'formula', latex: text.slice(i + 1, end), start: i, end: end + 1 })
        i = end + 1
        continue
      }
    }
    tokens.push({ kind: 'text', text: text[i] })
    i++
  }
  return tokens
}

/**
 * 純文字轉內容：$...$、$$...$$、\(...\)、\[...\] 成為公式。
 * $ 後接空白或結尾 $ 後接數字不視為公式；\$ 為錢號。
 */
export function parseFormulaText(text: string): Segment[] {
  return normalizeContent(
    scanFormulaText(text).map(
      (token): Segment =>
        token.kind === 'text' ? { type: 'text', text: token.text } : { type: 'formula', latex: token.latex },
    ),
  )
}

/** 文字中會轉為公式的原始碼範圍 [start, end) */
export function formulaRanges(text: string): [number, number][] {
  return scanFormulaText(text).flatMap((token) => (token.kind === 'formula' ? [[token.start, token.end]] : []))
}

/** 文字片段中的 $...$ 轉為公式（圖片不變） */
export function textToFormula(content: Segment[]): Segment[] {
  return normalizeContent(
    content.flatMap((segment) => (segment.type === 'text' ? parseFormulaText(segment.text) : [segment])),
  )
}

/**
 * 公式轉為 $latex$ 文字，供編輯器以文字修改；
 * 原有文字會被誤判為公式時（或 escapeAll），文字中的 $ 改寫為 \$，轉回後仍是錢號
 */
export function formulaToText(content: Segment[], escapeAll = false): Segment[] {
  return convertToText(content, escapeAll || needsEscape(content))
}

const escapeDollar = (text: string) => text.replaceAll('$', '\\$')

function convertToText(content: Segment[], escape: boolean): Segment[] {
  return normalizeContent(
    content.map((segment): Segment => {
      if (segment.type === 'formula') return { type: 'text', text: `$${segment.latex}$` }
      if (segment.type === 'text' && escape) return { type: 'text', text: escapeDollar(segment.text) }
      return segment
    }),
  )
}

function needsEscape(content: Segment[]): boolean {
  return !contentEquals(textToFormula(convertToText(content, false)), normalizeContent(content))
}

/**
 * 內容位置（第 segment 個片段的第 offset 個字；公式／圖片 offset 0 為前、1 為後）
 * 換算成 formulaToText 後的位置：文字與 $latex$ 每字算 1，圖片算 1
 */
export function editableOffset(content: Segment[], segment: number, offset: number): number {
  const escape = needsEscape(content)
  const text = (value: string) => (escape ? escapeDollar(value) : value).length
  const size = (s: Segment) => (s.type === 'text' ? text(s.text) : s.type === 'formula' ? s.latex.length + 2 : 1)
  let units = 0
  content.slice(0, segment).forEach((s) => (units += size(s)))
  const current = content[segment]
  if (current?.type === 'text') units += text(current.text.slice(0, offset))
  else if (current && offset > 0) units += size(current)
  return units
}
