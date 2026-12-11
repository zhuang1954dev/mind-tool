import { describe, expect, it } from 'vitest'
import { findDropTarget } from './dropTarget'
import { computeLayout } from './layout'
import type { Canvas, Layout } from './model'
import { addChild, createCanvas, moveNode, setCollapsed } from './operations'

const measure = () => ({ width: 100, height: 20 })
const options = { margin: 32, leafReach: 120 }

// root → a, b, c；a → a1
function setup(layout: Layout = 'logic', collapseA = false) {
  let file: Canvas = { ...createCanvas('畫布 1', '主題', 0), layout }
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
  if (collapseA) file = setCollapsed(file, a, true, 0)
  const boxes = computeLayout(file, measure)
  const center = (id: string) => ({ x: boxes[id].x + boxes[id].width / 2, y: boxes[id].y + boxes[id].height / 2 })
  const at = (id: string, ratio: number) => ({ x: center(id).x, y: boxes[id].y + boxes[id].height * ratio })
  const outside = (id: string, dx: number, dy = 0) => {
    const box = boxes[id]
    const x = box.side === 'left' ? box.x - dx : box.x + box.width + dx
    return { x, y: center(id).y + dy }
  }
  return { file, boxes, root, a, b, c, a1, at, outside }
}

/** n 層單線節點鏈（#140） */
function chain(n: number) {
  const file: Canvas = { ...createCanvas('畫布 1', '主題', 0), layout: 'logic' }
  let parent = file.nodes[file.rootId]
  for (let i = 1; i < n; i++) {
    const child = { ...parent, id: `n${i}`, parentId: parent.id, children: [] }
    parent.children = [child.id]
    file.nodes[child.id] = child
    parent = child
  }
  return { file, boxes: computeLayout(file, measure) }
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

describe('findDropTarget', () => {
  it('指標在同層節點上：依高度在同層之間排序', () => {
    const { file, boxes, root, a, b, c, at } = setup()
    expect(findDropTarget(file, boxes, c, at(a, 0.4), options)).toMatchObject({ parentId: root, index: 0 })
    expect(findDropTarget(file, boxes, c, at(b, 0.4), options)).toMatchObject({ parentId: root, index: 1 })
    const target = findDropTarget(file, boxes, a, at(b, 0.9), options)!
    expect(target).toMatchObject({ parentId: root, index: 1 })
    const moved = moveNode(file, a, target.parentId, target.index, 0)
    expect(moved.nodes[root].children).toEqual([b, a, c])
  })

  it('指標在節點的子節點方向外側：成為它的子節點，預覽在它右側', () => {
    const { file, boxes, b, c, outside } = setup()
    const target = findDropTarget(file, boxes, c, outside(b, 20), options)!
    expect(target).toMatchObject({ parentId: b, index: 0 })
    expect(target.slot.x).toBe(boxes[b].x + boxes[b].width + 40)
    expect(target.slot.y).toBe(boxes[b].y)
  })

  it('沒有子節點的節點往外 120 內有效，超過就沒有目標', () => {
    const { file, boxes, c, a1, outside } = setup('mindmap')
    expect(findDropTarget(file, boxes, a1, outside(c, 110), options)).toMatchObject({ parentId: c })
    expect(findDropTarget(file, boxes, a1, outside(c, 130), options)).toBeNull()
  })

  it('依指標高度插到新父節點的子節點之間', () => {
    const { file, boxes, a, c, a1, outside } = setup()
    expect(findDropTarget(file, boxes, c, outside(a, 20, -5), options)).toMatchObject({ parentId: a, index: 0 })
    const below = findDropTarget(file, boxes, c, outside(a, 20, 5), options)!
    expect(below).toMatchObject({ parentId: a, index: 1 })
    expect(below.slot.y).toBe(boxes[a1].y + boxes[a1].height + 12)
  })

  it('指標在根節點上：成為根節點的子節點', () => {
    const { file, boxes, root, a1, at } = setup()
    expect(findDropTarget(file, boxes, a1, at(root, 0.75), options)).toMatchObject({ parentId: root, index: 2 })
  })

  it('心智圖：左側往左找父節點；根節點左半插到左側', () => {
    const { file, boxes, root, c, a1, at, outside } = setup('mindmap')
    expect(boxes[c].side).toBe('left')
    expect(findDropTarget(file, boxes, a1, outside(c, 20), options)).toMatchObject({ parentId: c, index: 0 })
    const left = { x: boxes[root].x + 5, y: at(root, 0.75).y }
    expect(findDropTarget(file, boxes, a1, left, options)).toMatchObject({ parentId: root, index: 3 })
  })

  it('收合的節點：排到最後一個子節點', () => {
    const { file, boxes, a, c, outside } = setup('logic', true)
    const target = findDropTarget(file, boxes, c, outside(a, 20), options)!
    expect(target).toMatchObject({ parentId: a, index: 1 })
    expect(target.slot.x).toBe(boxes[a].x + boxes[a].width + 40)
  })

  it('找不到父節點：沒有目標', () => {
    const { file, boxes, a } = setup()
    expect(findDropTarget(file, boxes, a, { x: 9999, y: 9999 }, options)).toBeNull()
  })

  it('自己與自己的子孫不會成為目標', () => {
    const { file, boxes, a, a1, at } = setup()
    const tight = { margin: 0, leafReach: 0 }
    expect(findDropTarget(file, boxes, a, at(a1, 0.5), tight)).toBeNull()
    expect(findDropTarget(file, boxes, a, at(a, 0.5), tight)?.parentId).not.toBe(a)
  })

  it('拖曳 20000 層分支的頂端也能找到放置位置（#140）', () => {
    const { file, boxes } = chain(20000)
    const root = boxes[file.rootId]
    const point = { x: root.x + root.width / 2, y: root.y + root.height / 2 }
    expect(findDropTarget(file, boxes, 'n1', point, options)).toMatchObject({ parentId: file.rootId })
  })

  it('8000 層單線節點鏈中拖曳最末節點也能找到放置位置（#140）', () => {
    const { file, boxes } = chain(8000)
    const box = boxes.n7999
    const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    expect(findDropTarget(file, boxes, 'n7999', point, options)).toMatchObject({ parentId: 'n7998' })
  }, 60_000)

  it('10000 層單線節點鏈中指標在節點外時，在線性時間內找到放置位置（#150）', () => {
    const { file, boxes } = chain(10000)
    const box = boxes.n9998
    const point = { x: box.x + box.width + 60, y: box.y + box.height / 2 }
    const start = performance.now()
    expect(findDropTarget(file, boxes, 'n9999', point, options)).toMatchObject({ parentId: 'n9998' })
    expect(performance.now() - start).toBeLessThan(1000)
  }, 60_000)
})

describe('循環資料（#140）', () => {
  it('找放置位置時每個節點只走一次', () => {
    const canvas = cyclic()
    const boxes = computeLayout(canvas, measure)
    const [a] = canvas.nodes[canvas.rootId].children
    const root = boxes[canvas.rootId]
    const point = { x: root.x + root.width + 60, y: root.y + root.height / 2 }
    expect(() => findDropTarget(canvas, boxes, a, point, options)).not.toThrow()
  })
})
