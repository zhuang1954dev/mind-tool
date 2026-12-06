import { describe, expect, it } from 'vitest'
import { editableOffset, formulaRanges, formulaToText, parseFormulaText, textToFormula } from './plainTextFormula'

const f = (latex: string) => ({ type: 'formula', latex })
const t = (text: string) => ({ type: 'text', text })

describe('parseFormulaText', () => {
  it('沒有公式時為純文字', () => {
    expect(parseFormulaText('一般文字')).toEqual([t('一般文字')])
    expect(parseFormulaText('')).toEqual([])
  })

  it('四種公式寫法', () => {
    expect(parseFormulaText('面積 $\\pi r^2$ 公分')).toEqual([t('面積 '), f('\\pi r^2'), t(' 公分')])
    expect(parseFormulaText('$$ a+b $$')).toEqual([f('a+b')])
    expect(parseFormulaText('\\(x\\)與\\[y\\]')).toEqual([f('x'), t('與'), f('y')])
  })

  it('$ 後接空白、結尾 $ 後接數字不是公式', () => {
    expect(parseFormulaText('價格 $ 5 元')).toEqual([t('價格 $ 5 元')])
    expect(parseFormulaText('$5 到 $6')).toEqual([t('$5 到 $6')])
    expect(parseFormulaText('a $x $')).toEqual([t('a $x $')])
  })

  it('\\$ 為錢號', () => {
    expect(parseFormulaText('\\$5 與 $x$')).toEqual([t('$5 與 '), f('x')])
  })

  it('公式內的 \\$ 不結束公式；單一 $ 不跨行', () => {
    expect(parseFormulaText('$a\\$b$')).toEqual([f('a\\$b')])
    expect(parseFormulaText('$a\nb$')).toEqual([t('$a\nb$')])
  })

  it('沒有結尾或內容空白時保留原文', () => {
    expect(parseFormulaText('$x')).toEqual([t('$x')])
    expect(parseFormulaText('$$ $$')).toEqual([t('$$ $$')])
    expect(parseFormulaText('\\(x')).toEqual([t('\\(x')])
  })
})

describe('formulaToText／textToFormula', () => {
  const image = { type: 'image', assetId: 'img1', width: 100, height: 50 } as const

  it('公式轉為 $latex$ 文字，轉回後一致', () => {
    const content = [t('面積 '), f('\\pi r^2'), t(' 公分'), image, f('x')]
    const text = formulaToText(content as never)
    expect(text).toEqual([t('面積 $\\pi r^2$ 公分'), image, t('$x$')])
    expect(textToFormula(text)).toEqual(content)
  })

  it('文字中會被誤判為公式的 $ 改寫為 \\$，轉回後仍是文字', () => {
    const content = [t('價格 $a$ 與 '), f('y')]
    const text = formulaToText(content as never)
    expect(text).toEqual([t('價格 \\$a\\$ 與 $y$')])
    expect(textToFormula(text)).toEqual(content)
  })

  it('editableOffset 換算展開後的位置', () => {
    const content = [t('面積 '), f('\\pi'), t(' 公分'), image] as never
    expect(editableOffset(content, 0, 1)).toBe(1)
    expect(editableOffset(content, 1, 0)).toBe(3)
    expect(editableOffset(content, 1, 1)).toBe(8)
    expect(editableOffset(content, 2, 2)).toBe(10)
    expect(editableOffset(content, 3, 1)).toBe(12)
    expect(editableOffset(content, 9, 0)).toBe(12)
    expect(editableOffset([t('價格 $a$ 與 '), f('y')] as never, 0, 5)).toBe(6)
  })

  it('不會誤判的 $ 保持原樣；escapeAll 時一律改寫', () => {
    const content = [t('$5 到 $6')]
    expect(formulaToText(content as never)).toEqual(content)
    expect(formulaToText([...content, f('x')] as never, true)).toEqual([t('\\$5 到 \\$6$x$')])
    expect(textToFormula([t('\\$5 到 \\$6 值 $x$')] as never)).toEqual([t('$5 到 $6 值 '), f('x')])
  })
})

describe('formulaRanges', () => {
  it('回傳公式原始碼的範圍，含分隔符號', () => {
    expect(formulaRanges('面積 $\\pi r^2$ 與 $$x$$')).toEqual([
      [3, 12],
      [15, 20],
    ])
  })

  it('錢號與不成立的 $ 不算公式', () => {
    expect(formulaRanges('\\$5 和 $ 10')).toEqual([])
    expect(formulaRanges('\\(a\\) b')).toEqual([[0, 5]])
  })
})
