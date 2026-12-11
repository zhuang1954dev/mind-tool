import { describe, expect, it, vi } from 'vitest'

vi.mock('katex/dist/katex.min.css', () => ({}))

const { contentToHtml } = await import('./contentDom')

describe('contentToHtml', () => {
  it('圖片寬高不是數字時不產生 HTML 標籤 (#35)', () => {
    const html = contentToHtml([
      { type: 'image', assetId: 'a', width: '1"><img src=x onerror=alert(1)>' as never, height: 20 },
    ])
    expect(html).not.toContain('<img')
  })
})
