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

/** 點到節點矩形的距離；在矩形內為 0 */
function distanceTo(box: NodeBox, point: Point): number {
  const dx = Math.max(box.x - point.x, 0, point.x - (box.x + box.width))
  const dy = Math.max(box.y - point.y, 0, point.y - (box.y + box.height))
  return Math.hypot(dx, dy)
}

/** snapDistance：指標不在節點上時，吸附此距離內最近的節點成為其子節點（與 point 同座標系） */
export function findDropTarget(
  canvas: Canvas,
  boxes: Record<string, NodeBox>,
  draggedId: string,
  point: Point,
  snapDistance = 0,
): DropTarget | null {
  let hit: [string, NodeBox] | null = null
  let nearest = snapDistance
  for (const [id, candidate] of Object.entries(boxes)) {
    const distance = distanceTo(candidate, point)
    if (distance <= nearest) {
      hit = [id, candidate]
      nearest = distance
      if (distance === 0) break
    }
  }
  if (!hit) return null
  const [targetId, box] = hit
  if (isInSubtree(canvas, targetId, draggedId)) return null
  if (targetId === canvas.nodes[draggedId].parentId) return null

  const target = canvas.nodes[targetId]
  const ratio = (point.y - box.y) / box.height
  const snapped = nearest > 0
  const position: DropPosition =
    snapped || target.parentId === null || (ratio >= EDGE_RATIO && ratio <= 1 - EDGE_RATIO)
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
