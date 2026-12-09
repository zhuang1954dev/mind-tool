import { describe, expect, it } from 'vitest'
import { computeLayout } from './layout'
import type { Canvas } from './model'
import { findNeighbor } from './navigation'
import { addChild, createCanvas, setCollapsed } from './operations'

const measure = () => ({ width: 100, height: 20 })

// 心智圖：r1、r2 在右邊，l1 在左邊；r1 有子節點 r1a、r1b，l1 有子節點 l1a
function setup() {
  let file: Canvas = createCanvas('畫布 1', '主題', 0)
  const add = (parent: string) => {
    const r = addChild(file, parent, 0)
    file = r.canvas
    return r.nodeId!
  }
  const root = file.rootId
  const r1 = add(root)
  const r2 = add(root)
  const l1 = add(root)
  const r1a = add(r1)
  const r1b = add(r1)
  const l1a = add(l1)
  return { file, root, r1, r2, l1, r1a, r1b, l1a }
}

describe('findNeighbor', () => {
  it('根節點：右鍵到右邊第一個子節點，左鍵到左邊第一個子節點', () => {
    const { file, root, r1, l1 } = setup()
    const boxes = computeLayout(file, measure)
    expect(findNeighbor(file, boxes, root, 'right')).toBe(r1)
    expect(findNeighbor(file, boxes, root, 'left')).toBe(l1)
    expect(findNeighbor(file, boxes, root, 'up')).toBeNull()
  })

  it('右邊節點：右鍵到子節點，左鍵到父節點', () => {
    const { file, root, r1, r1a } = setup()
    const boxes = computeLayout(file, measure)
    expect(findNeighbor(file, boxes, r1, 'right')).toBe(r1a)
    expect(findNeighbor(file, boxes, r1, 'left')).toBe(root)
    expect(findNeighbor(file, boxes, r1a, 'right')).toBeNull()
  })

  it('左邊節點：左鍵到子節點，右鍵到父節點', () => {
    const { file, root, l1, l1a } = setup()
    const boxes = computeLayout(file, measure)
    expect(findNeighbor(file, boxes, l1, 'left')).toBe(l1a)
    expect(findNeighbor(file, boxes, l1, 'right')).toBe(root)
    expect(findNeighbor(file, boxes, l1a, 'right')).toBe(l1)
  })

  it('上下鍵在同一邊的同層節點間移動', () => {
    const { file, r1, r2, l1, r1a, r1b } = setup()
    const boxes = computeLayout(file, measure)
    expect(findNeighbor(file, boxes, r1, 'down')).toBe(r2)
    expect(findNeighbor(file, boxes, r2, 'up')).toBe(r1)
    expect(findNeighbor(file, boxes, r2, 'down')).toBeNull()
    expect(findNeighbor(file, boxes, l1, 'up')).toBeNull()
    expect(findNeighbor(file, boxes, r1a, 'down')).toBe(r1b)
  })

  it('收合的節點不進入子節點', () => {
    const { file, r1 } = setup()
    const collapsed = setCollapsed(file, r1, true, 0)
    const boxes = computeLayout(collapsed, measure)
    expect(findNeighbor(collapsed, boxes, r1, 'right')).toBeNull()
  })

  it('節點不存在時回傳 null', () => {
    const { file } = setup()
    const boxes = computeLayout(file, measure)
    expect(findNeighbor(file, boxes, 'missing', 'up')).toBeNull()
  })
})
