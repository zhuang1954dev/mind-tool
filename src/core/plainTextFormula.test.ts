import { describe, expect, it } from 'vitest'
import { parseFormulaText } from './plainTextFormula'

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
