import { describe, expect, it } from 'vitest'
import type { ClipNode, ClipPayload } from './clipboardTree'
import { decodePayload, encodePayload, extractRelations, extractTree, insertTrees, outlineText, outlineTrees } from './clipboardTree'
import { addRelation, relationsOf, updateRelation } from './relations'
import type { Canvas, Segment } from './model'
import { setNote } from './note'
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

/** 去掉 ref，只比對內容與結構 */
const stripRefs = (tree: ClipNode): ClipNode => {
  const { ref: _ref, ...rest } = tree
  return { ...rest, children: tree.children.map(stripRefs) }
}

/** n 層單線節點鏈（#140） */
function chain(n: number) {
  const canvas = createCanvas('畫布 1', 'n0', 0)
  let parent = canvas.nodes[canvas.rootId]
  for (let i = 1; i < n; i++) {
    const child = { ...parent, id: `n${i}`, parentId: parent.id, children: [], content: [{ type: 'text' as const, text: `n${i}` }] }
    parent.children = [child.id]
    canvas.nodes[child.id] = child
    parent = child
  }
  return { canvas, last: parent.id }
}

/** n 層單線分支（#140） */
function chainTree(n: number): ClipNode {
  let tree = leaf([text(`${n - 1}`)])
  for (let i = n - 2; i >= 0; i--) tree = leaf([text(`${i}`)], [tree])
  return tree
}

function depthOf(tree: ClipNode): number {
  let depth = 1
  while (tree.children.length > 0) {
    tree = tree.children[0]
    depth++
  }
  return depth
}

/** 根 → a → b，b 的子節點又指回 a（不合法的循環資料） */
function cyclic(): Canvas {
  let canvas: Canvas = createCanvas('畫布 1', '主題', 0)
  const a = addChild(canvas, canvas.rootId, 0)
  const b = addChild(a.canvas, a.nodeId!, 0)
  canvas = b.canvas
  const bNode = canvas.nodes[b.nodeId!]
  return { ...canvas, nodes: { ...canvas.nodes, [bNode.id]: { ...bNode, children: [a.nodeId!] } } }
}

describe('clipboardTree', () => {
  it('extractTree 取出整個分支', () => {
    const { file, a, b } = sample()
    expect(extractTree(file, a)).toEqual({
      content: [text('A '), formula],
      style: { color: '#e53e3e' },
      collapsed: false,
      children: [{ ...leaf([image]), ref: b }],
      ref: a,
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
    expect(stripRefs(extractTree(next, ids[0])!)).toEqual(stripRefs(tree))
  })

  it('複製分支帶上兩端都在分支內的關聯線，貼上後改連到新節點', () => {
    const { file, a, b } = sample()
    const inside = addRelation(file, a, b, T0)
    const outside = addRelation(inside.canvas, file.rootId, b, T0)
    const styled = updateRelation(outside.canvas, inside.relationId!, { label: '依據', sourceControl: { x: 1, y: 2 }, style: { arrow: 'both' } }, T0)
    const tree = extractTree(styled, a)!
    const relations = extractRelations(styled, [tree])
    expect(relations).toEqual([{ sourceRef: a, targetRef: b, label: '依據', sourceControl: { x: 1, y: 2 }, style: { arrow: 'both' } }])
    const { canvas: next, ids } = insertTrees(styled, styled.rootId, [tree], T1, relations)
    const copy = next.nodes[ids[0]]
    const added = Object.values(relationsOf(next)).filter((r) => r.sourceId === ids[0])
    expect(added).toHaveLength(1)
    expect(added[0]).toMatchObject({ targetId: copy.children[0], label: '依據', style: { arrow: 'both' }, updatedAt: T1 })
    expect(Object.keys(relationsOf(next))).toHaveLength(3)
  })

  it('貼上時兩端不在貼上內容中、或樣式不合法的關聯線：前者略過，後者捨棄不合法的欄位', () => {
    const { file, a } = sample()
    const tree = extractTree(file, a)!
    const { canvas: next, ids } = insertTrees(file, file.rootId, [tree], T1, [
      { sourceRef: a, targetRef: 'elsewhere', label: '', style: {} },
      { sourceRef: a, targetRef: tree.children[0].ref!, label: 'x', style: { color: 'red;', arrow: 'none' } },
    ])
    const relations = Object.values(relationsOf(next))
    expect(relations).toHaveLength(1)
    expect(relations[0]).toMatchObject({ sourceId: ids[0], style: { arrow: 'none' } })
    expect(relations[0].style.color).toBeUndefined()
  })

  it('decodePayload 只保留格式正確的關聯線', () => {
    const json = JSON.stringify({
      app: 'sprout',
      version: 1,
      kind: 'nodes',
      fileId: 'f',
      trees: [leaf([text('A')])],
      relations: [{ sourceRef: 'a', targetRef: 'b', label: 'ok', style: {} }, { sourceRef: 1, targetRef: 'b', label: 'bad', style: {} }],
    })
    const payload = decodePayload(json)
    expect(payload?.kind === 'nodes' && payload.relations).toEqual([{ sourceRef: 'a', targetRef: 'b', label: 'ok', style: {} }])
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
    expect(decodePayload(JSON.stringify({ app: 'sprout', version: 1, kind: 'content', fileId: 'f', content: [{ type: 'x' }] }))).toBeNull()
  })

  it('10000 層的分支也能取出（#140）', () => {
    const { canvas } = chain(10000)
    expect(depthOf(extractTree(canvas, canvas.rootId)!)).toBe(10000)
  })

  it('10000 層的分支也能貼上（#140）', () => {
    const canvas = createCanvas('畫布 1', '根', T0)
    const { canvas: next, ids } = insertTrees(canvas, canvas.rootId, [chainTree(10000)], T1)
    expect(Object.keys(next.nodes)).toHaveLength(10001)
    expect(depthOf(extractTree(next, ids[0])!)).toBe(10000)
  })

  it('10000 層的分支也能轉成大綱文字（#140）', () => {
    const lines = outlineText([chainTree(10000)]).split('\n')
    expect(lines).toHaveLength(10000)
    expect(lines[9999]).toBe('\t'.repeat(9999) + '9999')
  })

  it('10000 層的分支也能從剪貼簿解析（#140）', () => {
    const node = '{"content":[{"type":"text","text":"x"}],"style":{},"collapsed":false,"children":['
    const json = `{"app":"sprout","version":1,"kind":"nodes","fileId":"f","trees":[${node.repeat(10000)}${']}'.repeat(10000)}]}`
    const payload = decodePayload(json)
    expect(payload?.kind === 'nodes' && depthOf(payload.trees[0])).toBe(10000)
  })
})

describe('循環資料（#140）', () => {
  it('取出分支時每個節點只走一次', () => {
    const canvas = cyclic()
    const tree = extractTree(canvas, canvas.rootId)!
    expect(tree.children).toHaveLength(1)
    expect(tree.children[0].children).toHaveLength(1)
    expect(tree.children[0].children[0].children).toHaveLength(0)
  })
})

describe('備註隨分支複製', () => {
  it('節點與關聯線的備註一起複製、貼上', () => {
    const { file, a, b } = sample()
    let canvas = setNote(file, { kind: 'node', id: b }, [text('節點備註'), image], T0)
    const added = addRelation(canvas, a, b, T0)
    canvas = setNote(added.canvas, { kind: 'relation', id: added.relationId! }, [text('線備註')], T0)
    const tree = extractTree(canvas, a)!
    const relations = extractRelations(canvas, [tree])
    expect(tree.note).toBeUndefined()
    expect(tree.children[0].note).toEqual([text('節點備註'), image])
    expect(relations[0].note).toEqual([text('線備註')])

    const payload = decodePayload(encodePayload({ kind: 'nodes', fileId: 'f', trees: [tree], relations }))!
    expect(payload.kind === 'nodes' && payload.trees[0].children[0].note).toEqual([text('節點備註'), image])
    const { canvas: pasted, ids } = insertTrees(canvas, canvas.rootId, payload.kind === 'nodes' ? payload.trees : [], T1, relations)
    const newB = pasted.nodes[pasted.nodes[ids[0]].children[0]]
    expect(pasted.nodes[ids[0]].note).toBeUndefined()
    expect(newB.note).toEqual([text('節點備註'), image])
    const copied = Object.values(relationsOf(pasted)).find((r) => r.sourceId === ids[0])!
    expect(copied.note).toEqual([text('線備註')])
  })

  it('空白備註貼上後視為沒有備註', () => {
    const { file } = sample()
    const { canvas, ids } = insertTrees(file, file.rootId, [{ ...leaf([text('x')]), note: [text('')] }], T1)
    expect('note' in canvas.nodes[ids[0]]).toBe(false)
  })

  it('備註格式不符時不視為本工具內容', () => {
    const bad = { app: 'sprout', version: 1, kind: 'nodes', fileId: 'f', trees: [{ ...leaf([text('x')]), note: 'x' }] }
    expect(decodePayload(JSON.stringify(bad))).toBeNull()
  })
})
