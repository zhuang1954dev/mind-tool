import type { NodeBox } from './layout'
import { DEFAULT_OPTIONS } from './layout'
import type { Canvas } from './model'
import type { Point } from './viewport'

type BranchSide = 'left' | 'right'

export interface DropTarget {
  parentId: string
  index: number
  /** 放開後預計的位置，供預覽 */
  slot: NodeBox
}

export interface DropOptions {
  /** 分支上下的容許範圍（與 point 同座標系） */
  margin: number
  /** 沒有子節點的節點，往子節點方向的有效距離（與 point 同座標系） */
  leafReach: number
}

function subtreeOf(canvas: Canvas, id: string): Set<string> {
  const set = new Set<string>()
  const stack = [id]
  while (stack.length > 0) {
    const current = stack.pop()!
    if (set.has(current)) continue
    set.add(current)
    const { children } = canvas.nodes[current]
    for (let i = children.length - 1; i >= 0; i--) stack.push(children[i])
  }
  return set
}

interface Extent {
  top: number
  bottom: number
  left: number
  right: number
}

/** 每個節點連同可見、未拖曳的子孫所佔的範圍，由下往上一次算完 */
function extentsOf(canvas: Canvas, boxes: Record<string, NodeBox>, skip: Set<string>): Map<string, Extent> {
  const order: string[] = []
  const seen = new Set<string>()
  const stack = [canvas.rootId]
  while (stack.length > 0) {
    const id = stack.pop()!
    if (seen.has(id) || !boxes[id] || skip.has(id)) continue
    seen.add(id)
    order.push(id)
    for (const child of canvas.nodes[id].children) stack.push(child)
  }
  const extents = new Map<string, Extent>()
  for (let i = order.length - 1; i >= 0; i--) {
    const id = order[i]
    const box = boxes[id]
    const extent = { top: box.y, bottom: box.y + box.height, left: box.x, right: box.x + box.width }
    for (const child of canvas.nodes[id].children) {
      const sub = extents.get(child)
      if (!sub) continue
      extent.top = Math.min(extent.top, sub.top)
      extent.bottom = Math.max(extent.bottom, sub.bottom)
      extent.left = Math.min(extent.left, sub.left)
      extent.right = Math.max(extent.right, sub.right)
    }
    extents.set(id, extent)
  }
  return extents
}

function contains(box: NodeBox, point: Point): boolean {
  return (
    point.x >= box.x &&
    point.x <= box.x + box.width &&
    point.y >= box.y &&
    point.y <= box.y + box.height
  )
}

export function findDropTarget(
  canvas: Canvas,
  boxes: Record<string, NodeBox>,
  draggedId: string,
  point: Point,
  { margin, leafReach }: DropOptions,
): DropTarget | null {
  const { hGap, vGap } = DEFAULT_OPTIONS
  const skip = subtreeOf(canvas, draggedId)
  const rootBox = boxes[canvas.rootId]
  const rootSide: BranchSide =
    canvas.layout === 'mindmap' && point.x < rootBox.x + rootBox.width / 2 ? 'left' : 'right'
  const sideOf = (id: string): BranchSide => (id === canvas.rootId ? rootSide : (boxes[id].side as BranchSide))
  const kidsOn = (id: string, side: BranchSide) =>
    canvas.nodes[id].children.filter(
      (k) => boxes[k] && !skip.has(k) && (id !== canvas.rootId || boxes[k].side === side),
    )
  const anchorOf = (id: string, side: BranchSide) =>
    side === 'right' ? boxes[id].x + boxes[id].width : boxes[id].x

  let parentId: string | null = null
  let side: BranchSide = 'right'

  // 指標在節點上：與它的同層一起排序；在根節點上：成為根節點的子節點
  for (const [id, box] of Object.entries(boxes)) {
    if (skip.has(id) || !contains(box, point)) continue
    parentId = id === canvas.rootId ? id : canvas.nodes[id].parentId
    side = sideOf(id)
    break
  }

  // 指標在節點外：往子節點方向找最近、且指標高度在分支範圍內的節點
  if (parentId === null) {
    let best: { id: string; side: BranchSide; dx: number; dy: number } | null = null
    const extents = extentsOf(canvas, boxes, skip)
    for (const [id, box] of Object.entries(boxes)) {
      if (skip.has(id)) continue
      const s = sideOf(id)
      const anchor = anchorOf(id, s)
      const kids = kidsOn(id, s)
      let top = box.y
      let bottom = box.y + box.height
      let far = 0
      for (const k of kids) {
        const sub = extents.get(k)
        if (!sub) continue
        top = Math.min(top, sub.top)
        bottom = Math.max(bottom, sub.bottom)
        far = Math.max(far, s === 'right' ? sub.right - anchor : anchor - sub.left)
      }
      const dx = s === 'right' ? point.x - anchor : anchor - point.x
      const reach = kids.length > 0 ? far + margin : leafReach
      if (dx < 0 || dx > reach || point.y < top - margin || point.y > bottom + margin) continue
      const dy = Math.abs(point.y - (box.y + box.height / 2))
      if (!best || dx < best.dx - 1 || (Math.abs(dx - best.dx) <= 1 && dy < best.dy)) {
        best = { id, side: s, dx, dy }
      }
    }
    if (!best) return null
    parentId = best.id
    side = best.side
  }

  const parent = canvas.nodes[parentId]
  const kids = kidsOn(parentId, side)
  const above = kids.filter((k) => boxes[k].y + boxes[k].height / 2 < point.y).length
  const remaining = parent.children.filter((k) => !skip.has(k))
  let index = above
  if (parentId === canvas.rootId && side === 'left') {
    index = remaining.filter((k) => boxes[k]?.side === 'right').length + above
  } else if (kids.length === 0) {
    index = remaining.length
  }

  const dragged = boxes[draggedId]
  const width = dragged.width
  const height = dragged.height
  let x: number
  let y: number
  if (kids.length > 0) {
    const ref = boxes[kids[Math.min(above, kids.length - 1)]]
    x = side === 'right' ? ref.x : ref.x + ref.width - width
    if (above === 0) y = boxes[kids[0]].y - vGap - height
    else if (above === kids.length) {
      const last = boxes[kids[above - 1]]
      y = last.y + last.height + vGap
    } else {
      const prev = boxes[kids[above - 1]]
      const next = boxes[kids[above]]
      y = (prev.y + prev.height + next.y) / 2 - height / 2
    }
  } else {
    const box = boxes[parentId]
    x = side === 'right' ? box.x + box.width + hGap : box.x - hGap - width
    y = box.y + box.height / 2 - height / 2
  }
  return { parentId, index, slot: { x, y, width, height, side } }
}
