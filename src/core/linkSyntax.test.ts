import { describe, expect, it } from 'vitest'
import { parseInline } from './inlineMarks'
import { textToFormula } from './plainTextFormula'
import {
  canvasLinkUrl,
  escapeLinkLabel,
  findLinkAt,
  formatLink,
  normalizeUrl,
  parseCanvasLink,
  remapCanvasLinks,
  unescapeLinkLabel,
} from './linkSyntax'

describe('findLinkAt', () => {
  const text = '看 [React](https://react.dev) 文件'
  const start = text.indexOf('[')
  const end = text.indexOf(')') + 1

  it('游標在連結內時回傳範圍、名稱與網址', () => {
    expect(findLinkAt(text, start + 2, start + 2)).toEqual({ start, end, label: 'React', url: 'https://react.dev' })
    expect(findLinkAt(text, end - 3, end - 3)?.start).toBe(start)
  })

  it('選取整段連結時回傳該連結', () => {
    expect(findLinkAt(text, start, end)?.url).toBe('https://react.dev')
  })

  it('游標在連結前後邊界或外面時回傳 null', () => {
    expect(findLinkAt(text, start, start)).toBeNull()
    expect(findLinkAt(text, end, end)).toBeNull()
    expect(findLinkAt(text, 0, 0)).toBeNull()
  })

  it('選取超出連結時回傳 null', () => {
    expect(findLinkAt(text, 0, end)).toBeNull()
  })

  it('多個連結時回傳游標所在的那一個', () => {
    const two = '[a](https://a.com) 和 [b](https://b.com)'
    expect(findLinkAt(two, two.indexOf('b'), two.indexOf('b'))?.label).toBe('b')
  })

  it('名稱含跳脫字元時保留原始文字', () => {
    const escaped = '[a\\]b](https://x.com)'
    expect(findLinkAt(escaped, 2, 2)?.label).toBe('a\\]b')
  })

  it('不合法的網址不算連結', () => {
    expect(findLinkAt('[a](ftp://x)', 1, 1)).toBeNull()
  })
})

describe('normalizeUrl', () => {
  it('沒有開頭時補 https://', () => {
    expect(normalizeUrl('react.dev')).toBe('https://react.dev')
    expect(normalizeUrl('localhost:3000/a')).toBe('https://localhost:3000/a')
  })

  it('接受 http、https、mailto，開頭轉小寫', () => {
    expect(normalizeUrl(' http://a.com ')).toBe('http://a.com')
    expect(normalizeUrl('HTTPS://a.com')).toBe('https://a.com')
    expect(normalizeUrl('mailto:me@a.com')).toBe('mailto:me@a.com')
  })

  it('其他開頭或空白回傳 null', () => {
    expect(normalizeUrl('ftp://a.com')).toBeNull()
    expect(normalizeUrl('javascript:alert(1)')).toBeNull()
    expect(normalizeUrl('   ')).toBeNull()
    expect(normalizeUrl('https://')).toBeNull()
  })

  it('空白與括號編碼', () => {
    expect(normalizeUrl('https://a.com/x y(1)')).toBe('https://a.com/x%20y%281%29')
  })
})

describe('formatLink', () => {
  it('產生連結語法，名稱留空時以網址為名稱', () => {
    expect(formatLink('React', 'https://react.dev')).toBe('[React](https://react.dev)')
    expect(formatLink('  ', 'https://react.dev')).toBe('[https://react.dev](https://react.dev)')
  })

  it('含特殊符號的名稱與網址能被解析還原', () => {
    const label = 'a [b] (c) *d* `e` ~f~ \\g'
    const url = normalizeUrl('https://x.com/p a(1)')!
    const leaves = parseInline(formatLink(label, url))
    expect(leaves.map((leaf) => leaf.text).join('')).toBe(label)
    expect(leaves.every((leaf) => leaf.link === url)).toBe(true)
  })

  it('跳脫後不會被當成公式', () => {
    const link = formatLink('a [b] (c)', 'https://x.com')
    expect(textToFormula([{ type: 'text', text: link }])).toEqual([{ type: 'text', text: link }])
  })

  it('名稱中的換行改為空白', () => {
    expect(escapeLinkLabel('a\nb')).toBe('a b')
  })

  it('跳脫與還原互為反向', () => {
    const label = 'a [b] \\c*'
    expect(unescapeLinkLabel(escapeLinkLabel(label))).toBe(label)
  })
})

describe('畫布連結', () => {
  it('產生並解析畫布連結與節點連結', () => {
    expect(canvasLinkUrl({ canvasId: 'c1' })).toBe('canvas:c1')
    expect(canvasLinkUrl({ canvasId: 'c1', nodeId: 'n1' })).toBe('canvas:c1#n1')
    expect(parseCanvasLink('canvas:c1')).toEqual({ canvasId: 'c1' })
    expect(parseCanvasLink('canvas:c1#n1')).toEqual({ canvasId: 'c1', nodeId: 'n1' })
  })

  it('不是畫布連結時回傳 null', () => {
    expect(parseCanvasLink('https://a.com')).toBeNull()
    expect(parseCanvasLink('canvas:')).toBeNull()
    expect(parseCanvasLink('canvas:a#b#c')).toBeNull()
  })

  it('畫布連結顯示為可點擊連結，在連結內可找到', () => {
    const text = formatLink('架構', canvasLinkUrl({ canvasId: 'c1', nodeId: 'n1' }))
    expect(parseInline(text)).toEqual([{ text: '架構', start: 1, marks: [], link: 'canvas:c1#n1' }])
    expect(findLinkAt(text, 2, 2)?.url).toBe('canvas:c1#n1')
  })

  it('使用者輸入的網址不接受 canvas: 開頭', () => {
    expect(normalizeUrl('canvas:c1')).toBeNull()
  })

  it('remapCanvasLinks 換掉連結中的畫布與節點 ID，其他文字不變', () => {
    const text = '見 [A](canvas:c1) 與 [B](canvas:c1#n1)、[C](https://a.com) canvas:c1'
    const result = remapCanvasLinks(text, new Map([['c1', 'C1']]), new Map([['n1', 'N1']]))
    expect(result).toBe('見 [A](canvas:C1) 與 [B](canvas:C1#N1)、[C](https://a.com) canvas:c1')
  })
})

