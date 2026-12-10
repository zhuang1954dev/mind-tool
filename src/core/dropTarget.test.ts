import { describe, expect, it } from 'vitest'
import { findDropTarget } from './dropTarget'
import { computeLayout } from './layout'
import type { Canvas } from './model'
import { addChild, createCanvas, moveNode } from './operations'

const measure = () => ({ width: 100, height: 20 })

// 邏輯圖：root → a, b, c；a → a1
function setup() {
  let file: Canvas = { ...createCanvas('畫布 1', '主題', 0), layout: 'logic' }
  const add = (parent: string) => {
    const r = addChild(file, parent, 0)
    file = r.canvas
    return r.nodeId!
  }
  const root = file.rootId
  const a = add(root)
  const b = add(root)
  const c = add(root)
  const a1 = add(a)
  const boxes = computeLayout(file, measure)
  const at = (id: string, ratio: number) => ({
    x: boxes[id].x + boxes[id].width / 2,
    y: boxes[id].y + boxes[id].height * ratio,
  })
  return { file, boxes, root, a, b, c, a1, at }
}

describe('findDropTarget', () => {
  it('節點中段：成為最後一個子節點', () => {
    const { file, boxes, a, c, a1, at } = setup()
    expect(findDropTarget(file, boxes, c, at(a, 0.5))).toEqual({
      targetId: a,
      position: 'child',
      parentId: a,
      index: 1,
    })
    expect(file.nodes[a].children).toEqual([a1])
  })

  it('節點上緣：插到它前面', () => {
    const { file, boxes, root, a, c, at } = setup()
    expect(findDropTarget(file, boxes, c, at(a, 0.1))).toEqual({
      targetId: a,
      position: 'before',
      parentId: root,
      index: 0,
    })
  })

  it('節點下緣：插到它後面，索引不計被拖的節點', () => {
    const { file, boxes, root, a, b, at } = setup()
    // 拖 a 到 b 下緣：扣掉 a 後 siblings 為 [b, c]，插在 b 後面 → 1
    const target = findDropTarget(file, boxes, a, at(b, 0.9))
    expect(target).toEqual({ targetId: b, position: 'after', parentId: root, index: 1 })
    const moved = moveNode(file, a, target!.parentId, target!.index, 0)
    expect(moved.nodes[root].children).toEqual([b, a, file.nodes[root].children[2]])
  })

  it('根節點只能成為子節點', () => {
    const { file, boxes, root, a1, at } = setup()
    expect(findDropTarget(file, boxes, a1, at(root, 0.05))?.position).toBe('child')
    expect(findDropTarget(file, boxes, a1, at(root, 0.95))?.position).toBe('child')
  })

  it('不能拖到自己或自己的子孫', () => {
    const { file, boxes, a, a1, at } = setup()
    expect(findDropTarget(file, boxes, a, at(a, 0.5))).toBeNull()
    expect(findDropTarget(file, boxes, a, at(a1, 0.5))).toBeNull()
  })

  it('拖到自己的父節點：沒有目標', () => {
    const { file, boxes, a, a1, at } = setup()
    expect(findDropTarget(file, boxes, a1, at(a, 0.1))).toBeNull()
    expect(findDropTarget(file, boxes, a1, at(a, 0.5))).toBeNull()
    expect(findDropTarget(file, boxes, a1, at(a, 0.9))).toBeNull()
    const box = boxes[a]
    expect(findDropTarget(file, boxes, a1, { x: box.x + box.width / 2, y: box.y - 5 }, 32)).toBeNull()
  })

  it('空白處沒有目標', () => {
    const { file, boxes, a } = setup()
    expect(findDropTarget(file, boxes, a, { x: 9999, y: 9999 })).toBeNull()
  })

  describe('就近吸附', () => {
    it('節點右側吸附距離內：成為它的子節點', () => {
      const { file, boxes, c, a1 } = setup()
      const box = boxes[a1]
      const point = { x: box.x + box.width + 20, y: box.y + box.height / 2 }
      expect(findDropTarget(file, boxes, c, point, 32)?.targetId).toBe(a1)
      expect(findDropTarget(file, boxes, c, point, 32)?.position).toBe('child')
    })

    it('節點上方或下方吸附：也成為它的子節點', () => {
      const { file, boxes, a, c } = setup()
      const box = boxes[c]
      const below = { x: box.x + box.width / 2, y: box.y + box.height + 5 }
      expect(findDropTarget(file, boxes, a, below, 32)).toMatchObject({ targetId: c, position: 'child', parentId: c })
      const top = boxes[a]
      const above = { x: top.x + top.width / 2, y: top.y - 5 }
      expect(findDropTarget(file, boxes, c, above, 32)).toMatchObject({ targetId: a, position: 'child', parentId: a })
    })

    it('根節點外吸附：成為子節點', () => {
      const { file, boxes, root, a1 } = setup()
      const box = boxes[root]
      const point = { x: box.x - 20, y: box.y + box.height / 2 }
      expect(findDropTarget(file, boxes, a1, point, 32)).toMatchObject({ targetId: root, position: 'child' })
    })

    it('取最近的節點', () => {
      const { file, boxes, c, a1 } = setup()
      const box = boxes[a1]
      const point = { x: box.x + box.width + 10, y: box.y + box.height / 2 }
      expect(findDropTarget(file, boxes, c, point, 1000)?.targetId).toBe(a1)
    })

    it('超過吸附距離：沒有目標', () => {
      const { file, boxes, c, a1 } = setup()
      const box = boxes[a1]
      const point = { x: box.x + box.width + 40, y: box.y + box.height / 2 }
      expect(findDropTarget(file, boxes, c, point, 32)).toBeNull()
    })

    it('吸附到自己或自己的子孫：沒有目標', () => {
      const { file, boxes, a, a1 } = setup()
      const box = boxes[a1]
      const point = { x: box.x + box.width + 10, y: box.y + box.height / 2 }
      expect(findDropTarget(file, boxes, a, point, 32)).toBeNull()
    })
  })
})
