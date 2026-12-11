import { describe, expect, it } from 'vitest'
import { extractTree } from '../core/clipboardTree'
import type { Canvas, Segment } from '../core/model'
import { addChild, createCanvas, updateContent } from '../core/operations'
import { parseMarkdownDoc, toMarkdownDoc } from './markdownDoc'

const text = (value: string): Segment => ({ type: 'text', text: value })

/** 依路徑建立檔案：[[content, children]] */
type Spec = [Segment[], Spec[]]

function build(spec: Spec): Canvas {
  let file = createCanvas('畫布 1', 'x', 100)
  file = updateContent(file, file.rootId, spec[0], 100)
  const add = (parentId: string, children: Spec[]) => {
    for (const [content, grand] of children) {
      const result = addChild(file, parentId, 100)
      file = updateContent(result.canvas, result.nodeId!, content, 100)
      add(result.nodeId!, grand)
    }
  }
  add(file.rootId, spec[1])
  return file
}

/** 第 depth 層的單線分支 */
function chain(depth: number): Spec {
  let spec: Spec = [[text(`L${depth}`)], []]
  for (let d = depth - 1; d >= 0; d--) spec = [[text(`L${d}`)], [spec]]
  return spec
}

const image = (assetId: string, width = 40, height = 20): Segment => ({ type: 'image', assetId, width, height })

/** 根 → a → b，b 的子節點又指回 a（不合法的循環資料） */
function cyclic(): Canvas {
  let canvas: Canvas = createCanvas('畫布 1', '主題', 0)
  const a = addChild(canvas, canvas.rootId, 0)
  const b = addChild(a.canvas, a.nodeId!, 0)
  canvas = b.canvas
  const bNode = canvas.nodes[b.nodeId!]
  return { ...canvas, nodes: { ...canvas.nodes, [bNode.id]: { ...bNode, children: [a.nodeId!] } } }
}

describe('toMarkdownDoc', () => {
  it('標題層級、段落、公式、錢號、圖片路徑', () => {
    const file = build([
      [text('物理')],
      [
        [
          [text('力學')],
          [
            [
              [
                text('牛頓第二定律 '),
                { type: 'formula', latex: 'F = ma' },
                text('\n質量固定時 $5\n- 不是清單\n# 不是標題\n1. 不是編號'),
                image('a'),
              ],
              [],
            ],
          ],
        ],
        [[text('電磁學'), image('a'), image('b', 80, 40)], []],
      ],
    ])
    const doc = toMarkdownDoc(file, { extensionOf: (id) => (id === 'b' ? 'jpg' : 'png') })
    expect(doc.text).toBe(
      [
        '# 物理',
        '',
        '## 力學',
        '',
        '### 牛頓第二定律 $F = ma$',
        '質量固定時 \\$5',
        '\\- 不是清單',
        '\\# 不是標題',
        '1\\. 不是編號![圖片 40x20](images/1.png)',
        '',
        '## 電磁學![圖片 40x20](images/1.png)![圖片 80x40](images/2.jpg)',
        '',
      ].join('\n'),
    )
    expect(doc.images).toEqual([
      { path: 'images/1.png', assetId: 'a', width: 40, height: 20 },
      { path: 'images/2.jpg', assetId: 'b', width: 80, height: 40 },
    ])
  })

  it('第 6 層以下改為縮排清單，清單之間不空行', () => {
    const file = build(chain(7))
    expect(toMarkdownDoc(file).text).toBe(
      '# L0\n\n## L1\n\n### L2\n\n#### L3\n\n##### L4\n\n###### L5\n\n- L6\n  - L7\n',
    )
  })
})

describe('parseMarkdownDoc', () => {
  const roundTrip = (file: Canvas) => {
    const doc = toMarkdownDoc(file)
    const tree = parseMarkdownDoc(doc.text, doc.images)
    const strip = (node: ReturnType<typeof extractTree>): unknown =>
      node && { content: node.content, children: node.children.map(strip) }
    expect(strip(tree)).toEqual(strip(extractTree(file, file.rootId)))
  }

  it('匯出再解析，節點樹與內容一致', () => {
    roundTrip(
      build([
        [text('物理 '), { type: 'formula', latex: 'x^2' }],
        [
          [[text('甲\n第二行 $5\n- 清單字\n# 井號\n3. 數字\n```不是程式碼'), image('a')], [[[text('乙')], []]]],
          [[image('a'), text('丙')], []],
        ],
      ]),
    )
    roundTrip(build(chain(8)))
    roundTrip(
      build([
        [text('**粗** *斜* ~~刪~~ `碼` [連](https://a.tw)')],
        [[[text('*斜開頭*\n**粗開頭**\n\\*星號')], []]],
      ]),
    )
  })

  it('外部 Markdown：跳級標題、清單縮排、第一行不是標題', () => {
    const tree = parseMarkdownDoc(
      ['前言', '說明', '', '### 跳級', '* 項目', '    * 子項', '  接續', '- 項目二', '## 同層'].join('\n'),
      [],
    )
    const show = (node: NonNullable<typeof tree>): unknown => [
      node.content.map((s) => (s.type === 'text' ? s.text : s.type)).join(''),
      node.children.map(show),
    ]
    expect(show(tree!)).toEqual([
      '前言\n說明',
      [
        ['跳級', [['項目', [['子項\n接續', []]]], ['項目二', []]]],
        ['同層', []],
      ],
    ])
  })

  it('圖片：已知路徑還原（替代文字可改大小），未知路徑保留為文字', () => {
    const tree = parseMarkdownDoc('# 根 ![圖片 100x50](images/1.png) ![x](other.png)', [
      { path: 'images/1.png', assetId: 'a', width: 40, height: 20 },
    ])
    expect(tree!.content).toEqual([text('根 '), image('a', 100, 50), text(' ![x](other.png)')])
  })

  it('程式碼區塊內的每一行都是文字，不當成標題或清單', () => {
    const tree = parseMarkdownDoc(['# 根', '```', '# 註解', '- 項目', '~~~', '```', '## 子'].join('\n'), [])
    expect(tree!.content).toEqual([text('根\n```\n# 註解\n- 項目\n~~~\n```')])
    expect(tree!.children.map((child) => child.content)).toEqual([[text('子')]])
  })

  it('沒有內容時回傳 null', () => {
    expect(parseMarkdownDoc('\n  \n', [])).toBeNull()
  })
})

describe('parseMarkdownDoc 長空白行效能（#33）', () => {
  const spaces = ' '.repeat(100_000)
  it.each([
    ['標題', `# x${spaces}y`],
    ['清單項目', `# 根\n- x${spaces}y`],
  ])('%s中間夾大量空白時在線性時間內完成', (_, input) => {
    const start = performance.now()
    parseMarkdownDoc(input, [])
    expect(performance.now() - start).toBeLessThan(1000)
  }, 60_000)
})

describe('深層節點（#140）', () => {
  it('5000 層單線節點鏈也能轉成 Markdown', () => {
    const canvas = createCanvas('畫布 1', 'n0', 0)
    let parent = canvas.nodes[canvas.rootId]
    for (let i = 1; i < 5000; i++) {
      const child = { ...parent, id: `n${i}`, parentId: parent.id, children: [], content: [text(`n${i}`)] }
      parent.children = [child.id]
      canvas.nodes[child.id] = child
      parent = child
    }
    const lines = toMarkdownDoc(canvas).text.split('\n').filter((line) => line !== '')
    expect(lines).toHaveLength(5000)
    expect(lines[4999]).toBe(`${'  '.repeat(4999 - 6)}- n4999`)
  })

  it('6000 層的 Markdown 也能轉回節點樹', () => {
    const lines = Array.from({ length: 6000 }, (_, i) => (i < 6 ? `${'#'.repeat(i + 1)} n${i}` : `${' '.repeat(i - 6)}- n${i}`))
    let tree = parseMarkdownDoc(lines.join('\n'), [])!
    let depth = 1
    while (tree.children.length > 0) {
      tree = tree.children[0]
      depth++
    }
    expect(depth).toBe(6000)
    expect(tree.content).toEqual([text('n5999')])
  })
})

describe('循環資料（#140）', () => {
  it('轉成 Markdown 時每個節點只走一次', () => {
    expect(toMarkdownDoc(cyclic()).text.match(/^#+/gm)).toHaveLength(3)
  })
})
