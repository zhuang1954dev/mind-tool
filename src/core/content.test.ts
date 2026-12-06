import { describe, expect, it } from 'vitest'
import { contentEquals, normalizeContent, plainText, textContent } from './content'
import type { Segment } from './model'

const formula: Segment = { type: 'formula', latex: 'x^2' }
const image: Segment = { type: 'image', assetId: 'img1', width: 100, height: 50 }

describe('content', () => {
  it('textContent 空字串為空內容', () => {
    expect(textContent('')).toEqual([])
    expect(textContent('a')).toEqual([{ type: 'text', text: 'a' }])
  })

  it('normalizeContent 合併相鄰文字並移除空文字', () => {
    expect(
      normalizeContent([
        { type: 'text', text: 'a' },
        { type: 'text', text: '' },
        { type: 'text', text: 'b' },
        formula,
        { type: 'text', text: '' },
        image,
        { type: 'text', text: 'c' },
      ]),
    ).toEqual([{ type: 'text', text: 'ab' }, formula, image, { type: 'text', text: 'c' }])
  })

  it('contentEquals 比較每個片段', () => {
    expect(contentEquals([formula, image], [{ ...formula }, { ...image }])).toBe(true)
    expect(contentEquals([formula], [{ type: 'formula', latex: 'y' }])).toBe(false)
    expect(contentEquals([image], [{ ...image, width: 80 }])).toBe(false)
    expect(contentEquals([formula], [formula, image])).toBe(false)
    expect(contentEquals([{ type: 'text', text: 'x^2' }], [formula])).toBe(false)
  })

  it('plainText 以 $ 表示公式、[圖片] 表示圖片', () => {
    expect(plainText([{ type: 'text', text: '面積 ' }, formula, image])).toBe('面積 $x^2$[圖片]')
  })
})
