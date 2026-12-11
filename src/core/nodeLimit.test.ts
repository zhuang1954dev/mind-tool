import { describe, expect, it } from 'vitest'
import type { Canvas } from './model'
import { MAX_CANVAS_NODES, canvasWithinLimit, fileWithinLimit } from './nodeLimit'
import { createFile } from './operations'

function withNodes(count: number): Canvas {
  const file = createFile('根', 0)
  const [canvas] = file.canvases
  const root = canvas.nodes[canvas.rootId]
  const nodes = { ...canvas.nodes }
  for (let i = 1; i < count; i++) nodes[`n${i}`] = { ...root, id: `n${i}`, parentId: root.id, children: [] }
  return { ...canvas, nodes }
}

describe('節點上限（#150）', () => {
  it('每張畫布最多 1500 個節點', () => {
    expect(MAX_CANVAS_NODES).toBe(1500)
    expect(canvasWithinLimit(withNodes(1500))).toBe(true)
    expect(canvasWithinLimit(withNodes(1501))).toBe(false)
  })

  it('檔案中任一張畫布超過上限就不符合', () => {
    const file = createFile('根', 0)
    expect(fileWithinLimit({ ...file, canvases: [withNodes(1500), withNodes(1500)] })).toBe(true)
    expect(fileWithinLimit({ ...file, canvases: [withNodes(10), withNodes(1501)] })).toBe(false)
  })
})
