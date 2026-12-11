import type { NodeBox } from './layout'
import type { Canvas, MindNode } from './model'

export type Direction = 'up' | 'down' | 'left' | 'right'

export function findNeighbor(
  canvas: Canvas,
  boxes: Record<string, NodeBox>,
  id: string,
  direction: Direction,
): string | null {
  const node = canvas.nodes[id]
  const box = boxes[id]
  if (!node || !box) return null

  const visibleChildren = (side: NodeBox['side']) =>
    node.children.filter((child) => boxes[child]?.side === side)

  if (direction === 'left' || direction === 'right') {
    if (box.side === 'root') return visibleChildren(direction)[0] ?? null
    const outward = box.side === direction
    if (outward) return visibleChildren(box.side)[0] ?? null
    return node.parentId
  }

  if (node.parentId === null) return null
  const siblings = canvas.nodes[node.parentId].children.filter(
    (sibling) => boxes[sibling]?.side === box.side,
  )
  const index = siblings.indexOf(id) + (direction === 'up' ? -1 : 1)
  return siblings[index] ?? null
}

/** 畫布的節點依樹狀順序展開，附深度 */
export function flattenNodes(canvas: Canvas): { node: MindNode; depth: number }[] {
  const result: { node: MindNode; depth: number }[] = []
  const seen = new Set<string>()
  const stack = [{ id: canvas.rootId, depth: 0 }]
  while (stack.length > 0) {
    const { id, depth } = stack.pop()!
    if (seen.has(id)) continue
    seen.add(id)
    const node = canvas.nodes[id]
    result.push({ node, depth })
    for (let i = node.children.length - 1; i >= 0; i--) stack.push({ id: node.children[i], depth: depth + 1 })
  }
  return result
}
