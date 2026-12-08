export type IndentDirection = 'indent' | 'outdent'

/** 在 at 插入 delta 個空白（delta > 0），或從 at 起刪除 -delta 個字（delta < 0） */
export interface LineEdit {
  at: number
  delta: number
}

export interface IndentResult {
  /** 依位置由前到後排列，位置以修改前的文字計算 */
  edits: LineEdit[]
  start: number
  end: number
}

export const INDENT = '  '

function lineStartOf(text: string, pos: number): number {
  return text.lastIndexOf('\n', pos - 1) + 1
}

function leadingSpaces(text: string, at: number): number {
  let count = 0
  while (count < INDENT.length && text[at + count] === ' ') count++
  return count
}

function mapPos(edits: LineEdit[], pos: number): number {
  let shift = 0
  for (const { at, delta } of edits) {
    if (delta > 0) {
      if (at <= pos) shift += delta
    } else if (pos >= at - delta) shift += delta
    else if (pos > at) shift -= pos - at
  }
  return pos + shift
}

/**
 * 選取範圍 [start, end] 涵蓋的每一行（未選取時為游標所在行）在行首增加 2 個空白，
 * 或移除行首最多 2 個空白；跨行選取的終點在行首時，該行不算在內
 */
export function indentLines(text: string, start: number, end: number, direction: IndentDirection): IndentResult {
  const last = end > start && lineStartOf(text, end) === end ? end - 1 : end
  const edits: LineEdit[] = []
  let at = lineStartOf(text, start)
  while (at <= last) {
    const delta = direction === 'indent' ? INDENT.length : -leadingSpaces(text, at)
    if (delta !== 0) edits.push({ at, delta })
    const next = text.indexOf('\n', at)
    if (next === -1) break
    at = next + 1
  }
  return { edits, start: mapPos(edits, start), end: mapPos(edits, end) }
}
