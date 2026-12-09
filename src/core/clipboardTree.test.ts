import { describe, expect, it } from 'vitest'
import type { ClipNode, ClipPayload } from './clipboardTree'
import { decodePayload, encodePayload, extractTree, insertTrees, outlineText, outlineTrees } from './clipboardTree'
import type { Segment } from './model'
import { addChild, createCanvas, setStyle, updateContent } from './operations'

const T0 = 1000
const T1 = 2000
const text = (t: string): Segment => ({ type: 'text', text: t })
const formula: Segment = { type: 'formula', latex: 'x^2' }
const image: Segment = { type: 'image', assetId: 'img1', width: 100, height: 50 }
const leaf = (content: Segment[], children: ClipNode[] = []): ClipNode => ({
  content,
  style: {},
  collapsed: false,
  children,
})

function sample() {
  const file = createCanvas('畫布 1', '根', T0)
  const { canvas: f1, nodeId: a } = addChild(file, file.rootId, T0)
  const { canvas: f2, nodeId: b } = addChild(f1, a!, T0)
  const f3 = updateContent(updateContent(f2, a!, [text('A '), formula], T0), b!, [image], T0)
  return { file: setStyle(f3, a!, { color: '#e53e3e' }, T0), a: a!, b: b! }
}

describe('clipboardTree', () => {
  it('extractTree 取出整個分支', () => {
    const { file, a } = sample()
    expect(extractTree(file, a)).toEqual({
      content: [text('A '), formula],
      style: { color: '#e53e3e' },
      collapsed: false,
      children: [leaf([image])],
    })
    expect(extractTree(file, 'missing')).toBeNull()
  })

  it('insertTrees 以新 ID 加到最後並展開父節點', () => {
    const { file, a } = sample()
    const tree = extractTree(file, a)!
    const { canvas: next, ids } = insertTrees(file, file.rootId, [tree, leaf([text('C')])], T1)
    const root = next.nodes[next.rootId]
    expect(root.children).toEqual([a, ...ids])
    expect(ids).toHaveLength(2)
    expect(ids[0]).not.toBe(a)
    const copy = next.nodes[ids[0]]
    expect(copy.content).toEqual(tree.content)
    expect(copy.style).toEqual({ color: '#e53e3e' })
    expect(next.nodes[copy.children[0]]).toMatchObject({ parentId: ids[0], content: [image], updatedAt: T1 })
    expect(extractTree(next, ids[0])).toEqual(tree)
  })

  it('insertTrees 捨棄不合法的樣式值', () => {
    const { file } = sample()
    const tree = { ...leaf([text('x')]), style: { background: 'url(https://example.com/t)', color: '#e53e3e' } }
    const { canvas: next, ids } = insertTrees(file, file.rootId, [tree], T1)
    expect(next.nodes[ids[0]].style).toEqual({ color: '#e53e3e' })
  })

  it('insertTrees 沒有分支或父節點不存在時回傳原檔案', () => {
    const { file } = sample()
    expect(insertTrees(file, file.rootId, [], T1).canvas).toBe(file)
    expect(insertTrees(file, 'missing', [leaf([text('x')])], T1).canvas).toBe(file)
  })

  it('outlineText 以 tab 縮排，公式寫成 $...$', () => {
    const tree = leaf([text('A '), formula], [leaf([text('B\nC')], [leaf([image])])])
    expect(outlineText([tree])).toBe('A $x^2$\n\tB C\n\t\t[圖片]')
  })

  it('outlineTrees 每行一個節點，縮排成為子節點，空行略過', () => {
    const trees = outlineTrees([text('甲\n  乙 '), formula, text('\n    丙\n\n  丁\n戊')])
    expect(trees).toEqual([
      leaf([text('甲')], [leaf([text('乙 '), formula], [leaf([text('丙')])]), leaf([text('丁')])]),
      leaf([text('戊')]),
    ])
  })

  it('outlineTrees tab 與空白縮排都可以', () => {
    expect(outlineTrees([text('a\n\tb\n        c')])).toEqual([leaf([text('a')], [leaf([text('b')], [leaf([text('c')])])])])
  })

  it('encodePayload／decodePayload 來回一致，格式不符回傳 null', () => {
    const nodes: ClipPayload = { kind: 'nodes', fileId: 'f1', trees: [leaf([text('a'), formula, image])] }
    const content: ClipPayload = { kind: 'content', fileId: 'f1', content: [formula] }
    expect(decodePayload(encodePayload(nodes))).toEqual(nodes)
    expect(decodePayload(encodePayload(content))).toEqual(content)
    expect(decodePayload('not json')).toBeNull()
    expect(decodePayload('{"app":"other","version":1}')).toBeNull()
    expect(decodePayload(JSON.stringify({ app: 'mind-tool', version: 1, kind: 'content', fileId: 'f', content: [{ type: 'x' }] }))).toBeNull()
  })
})
