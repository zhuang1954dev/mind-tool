import { describe, expect, it } from 'vitest'
import { decodePayload, encodePayload, extractTree, insertTrees } from '../core/clipboardTree'
import { findDropTarget } from '../core/dropTarget'
import { computeLayout } from '../core/layout'
import type { Canvas, MindFile, MindNode } from '../core/model'
import { MAX_CANVAS_NODES } from '../core/nodeLimit'
import { sanitizeStyle } from '../core/nodeStyle'
import { replaceTree } from '../core/replaceTree'
import { EXPORT_FORMAT, EXPORT_VERSION, isMindFile, parseExport, prepareImport } from './jsonFile'
import { parseMarkdownDoc, toMarkdownDoc } from './markdownDoc'

type Shape = 'wide' | 'deep' | 'mixed'

const parentOf: Record<Shape, (i: number) => number> = {
  wide: () => 0,
  deep: (i) => i - 1,
  mixed: (i) => Math.floor((i - 1) / 10),
}

/** n 個節點：wide 全掛在根節點下、deep 單線往下、mixed 每個節點 10 個子節點 */
function build(n: number, shape: Shape): Canvas {
  const nodes: Record<string, MindNode> = {}
  const style = sanitizeStyle({})
  for (let i = 0; i < n; i++) {
    const parentId = i === 0 ? null : `n${parentOf[shape](i)}`
    nodes[`n${i}`] = {
      id: `n${i}`,
      parentId,
      children: [],
      content: [{ type: 'text', text: `節點 ${i}` }],
      collapsed: false,
      style,
      updatedAt: 1,
    }
    if (parentId) nodes[parentId].children.push(`n${i}`)
  }
  return { id: 'c', title: '畫布', rootId: 'n0', nodes, layout: 'logic', updatedAt: 1 }
}

const counts = Array.from({ length: MAX_CANVAS_NODES / 100 }, (_, i) => (i + 1) * 100)
const cases = (['wide', 'deep', 'mixed'] as Shape[]).flatMap((shape) => counts.map((n) => [shape, n] as const))

describe('多節點情境（#150）', () => {
  it.each(cases)('%s %i 個節點：匯入、雲端讀入、貼上、Markdown、版面與拖曳皆正確且在 1 秒內完成', (shape, n) => {
    let id = 0
    const createId = () => `x${id++}`
    const canvas = build(n, shape)
    const file: MindFile = { id: 'f', title: '檔案', canvases: [canvas], createdAt: 1, updatedAt: 1 }
    const start = performance.now()

    const data = parseExport(JSON.stringify({ format: EXPORT_FORMAT, version: EXPORT_VERSION, exportedAt: 1, file, assets: {} }))
    expect(data).not.toBeNull()
    expect(Object.keys(prepareImport(data!, createId).file.canvases[0].nodes)).toHaveLength(n)

    expect(isMindFile(JSON.parse(JSON.stringify(file)))).toBe(true)

    const payload = decodePayload(encodePayload({ kind: 'nodes', fileId: 'f', trees: [extractTree(canvas, 'n0')!] }))
    expect(payload?.kind).toBe('nodes')
    const pasted = insertTrees(canvas, 'n0', payload!.kind === 'nodes' ? payload!.trees : [], 1).canvas
    expect(Object.keys(pasted.nodes)).toHaveLength(2 * n)

    const tree = parseMarkdownDoc(toMarkdownDoc(canvas).text, [])
    expect(Object.keys(replaceTree(canvas, tree!, 1).nodes)).toHaveLength(n)

    const boxes = computeLayout(canvas, () => ({ width: 80, height: 30 }))
    expect(Object.keys(boxes)).toHaveLength(n)

    const last = `n${n - 1}`
    const parent = boxes[canvas.nodes[last].parentId!]
    const point = { x: parent.x + parent.width + 20, y: parent.y + parent.height / 2 }
    expect(findDropTarget(canvas, boxes, last, point, { margin: 32, leafReach: 120 })?.parentId).toBe(
      canvas.nodes[last].parentId,
    )

    expect(performance.now() - start).toBeLessThan(1000)
  })
})
