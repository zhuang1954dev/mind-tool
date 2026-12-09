import type { NodeBox } from './layout'
import type { Canvas } from './model'
import type { Point } from './viewport'

export type DropPosition = 'before' | 'after' | 'child'

export interface DropTarget {
  targetId: string
  position: DropPosition
  parentId: string
  index: number
}

const EDGE_RATIO = 0.25

function isInSubtree(canvas: Canvas, id: string, rootId: string): boolean {
  let current: string | null = id
  while (current !== null) {
    if (current === rootId) return true
    current = canvas.nodes[current]?.parentId ?? null
  }
  return false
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
): DropTarget | null {
  const hit = Object.entries(boxes).find(([, box]) => contains(box, point))
  if (!hit) return null
  const [targetId, box] = hit
  if (isInSubtree(canvas, targetId, draggedId)) return null

  const target = canvas.nodes[targetId]
  const ratio = (point.y - box.y) / box.height
  const position: DropPosition =
    target.parentId === null || (ratio >= EDGE_RATIO && ratio <= 1 - EDGE_RATIO)
      ? 'child'
      : ratio < EDGE_RATIO
        ? 'before'
        : 'after'

  if (position === 'child') {
    const index = target.children.filter((id) => id !== draggedId).length
    return { targetId, position, parentId: targetId, index }
  }
  const parentId = target.parentId!
  const siblings = canvas.nodes[parentId].children.filter((id) => id !== draggedId)
  const index = siblings.indexOf(targetId) + (position === 'after' ? 1 : 0)
  return { targetId, position, parentId, index }
}
