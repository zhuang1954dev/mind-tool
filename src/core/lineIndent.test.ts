import { describe, expect, it } from 'vitest'
import type { IndentResult } from './lineIndent'
import { indentLines } from './lineIndent'

function apply(text: string, { edits }: IndentResult): string {
  let result = text
  for (const { at, delta } of [...edits].reverse()) {
    result = delta > 0 ? result.slice(0, at) + ' '.repeat(delta) + result.slice(at) : result.slice(0, at) + result.slice(at - delta)
  }
  return result
}

describe('indentLines', () => {
  it('游標所在行的行首加 2 個空白，游標跟著後移', () => {
    const text = 'ab\ncd\nef'
    const result = indentLines(text, 4, 4, 'indent')
    expect(apply(text, result)).toBe('ab\n  cd\nef')
    expect([result.start, result.end]).toEqual([6, 6])
  })

  it('游標在行首時移到新加的空白之後', () => {
    const result = indentLines('ab', 0, 0, 'indent')
    expect(apply('ab', result)).toBe('  ab')
    expect([result.start, result.end]).toEqual([2, 2])
  })

  it('跨多行選取時每一行都加', () => {
    const text = 'ab\ncd\nef'
    const result = indentLines(text, 1, 7, 'indent')
    expect(apply(text, result)).toBe('  ab\n  cd\n  ef')
    expect([result.start, result.end]).toEqual([3, 13])
  })

  it('跨行選取的終點在行首時，該行不縮排', () => {
    const text = 'ab\ncd\nef'
    const result = indentLines(text, 0, 6, 'indent')
    expect(apply(text, result)).toBe('  ab\n  cd\nef')
    expect([result.start, result.end]).toEqual([2, 10])
  })

  it('空行也會縮排', () => {
    const text = 'ab\n\ncd'
    expect(apply(text, indentLines(text, 0, 6, 'indent'))).toBe('  ab\n  \n  cd')
  })

  it('減少縮排移除行首最多 2 個空白', () => {
    const text = '    ab'
    const result = indentLines(text, 6, 6, 'outdent')
    expect(apply(text, result)).toBe('  ab')
    expect([result.start, result.end]).toEqual([4, 4])
  })

  it('行首空白不足 2 個時只移除現有空白，沒有空白的行不變', () => {
    const text = ' ab\ncd\n  ef'
    const result = indentLines(text, 0, text.length, 'outdent')
    expect(apply(text, result)).toBe('ab\ncd\nef')
    expect(result.edits).toEqual([
      { at: 0, delta: -1 },
      { at: 7, delta: -2 },
    ])
    expect([result.start, result.end]).toEqual([0, 8])
  })

  it('位置落在被移除的空白中時夾回行首', () => {
    const text = 'ab\n  cd'
    const result = indentLines(text, 4, 4, 'outdent')
    expect(apply(text, result)).toBe('ab\ncd')
    expect([result.start, result.end]).toEqual([3, 3])
  })

  it('沒有可移除的空白時不產生修改', () => {
    const result = indentLines('ab\ncd', 1, 4, 'outdent')
    expect(result).toEqual({ edits: [], start: 1, end: 4 })
  })
})
