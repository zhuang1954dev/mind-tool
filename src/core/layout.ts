import type { Canvas, MindNode } from './model'

export type Side = 'root' | 'left' | 'right'

export interface Size {
  width: number
  height: number
}

export interface NodeBox extends Size {
  x: number
  y: number
  side: Side
}

export interface LayoutOptions {
  hGap: number
  vGap: number
}

export type Measure = (node: MindNode) => Size

export const DEFAULT_OPTIONS: LayoutOptions = { hGap: 40, vGap: 12 }

export function computeLayout(
  canvas: Canvas,
  measure: Measure,
  options: Partial<LayoutOptions> = {},
): Record<string, NodeBox> {
  const { hGap, vGap } = { ...DEFAULT_OPTIONS, ...options }
  const sizes = new Map<string, Size>()
  const heights = new Map<string, number>()
  const boxes: Record<string, NodeBox> = {}

  const visibleChildren = (id: string): string[] => {
    const node = canvas.nodes[id]
    return node.collapsed ? [] : node.children
  }

  const sizeOf = (id: string): Size => {
    let size = sizes.get(id)
    if (!size) {
      size = measure(canvas.nodes[id])
      sizes.set(id, size)
    }
    return size
  }

  const groupHeight = (ids: string[]): number =>
    ids.reduce((sum, id) => sum + heights.get(id)!, 0) + vGap * Math.max(0, ids.length - 1)

  const rootId = canvas.rootId
  const kids = new Map<string, string[]>()
  const order = [rootId]
  const seen = new Set(order)
  for (let i = 0; i < order.length; i++) {
    const list: string[] = []
    for (const id of visibleChildren(order[i])) {
      if (seen.has(id)) continue
      seen.add(id)
      list.push(id)
    }
    kids.set(order[i], list)
    order.push(...list)
  }
  for (let i = order.length - 1; i >= 0; i--) {
    const id = order[i]
    heights.set(id, Math.max(sizeOf(id).height, groupHeight(kids.get(id)!)))
  }

  const pending: { id: string; side: 'left' | 'right'; anchorX: number; centerY: number }[] = []
  // anchorX: left edge for the right side, right edge for the left side
  const pushGroup = (ids: string[], side: 'left' | 'right', anchorX: number, centerY: number) => {
    let top = centerY - groupHeight(ids) / 2
    const group = ids.map((id) => {
      const height = heights.get(id)!
      const placement = { id, side, anchorX, centerY: top + height / 2 }
      top += height + vGap
      return placement
    })
    for (let i = group.length - 1; i >= 0; i--) pending.push(group[i])
  }

  const root = sizeOf(rootId)
  boxes[rootId] = { x: -root.width / 2, y: -root.height / 2, ...root, side: 'root' }

  const children = kids.get(rootId)!
  const rightCount = canvas.layout === 'mindmap' ? Math.ceil(children.length / 2) : children.length
  pushGroup(children.slice(rightCount), 'left', -root.width / 2 - hGap, 0)
  pushGroup(children.slice(0, rightCount), 'right', root.width / 2 + hGap, 0)
  while (pending.length > 0) {
    const { id, side, anchorX, centerY } = pending.pop()!
    const { width, height } = sizeOf(id)
    const x = side === 'right' ? anchorX : anchorX - width
    boxes[id] = { x, y: centerY - height / 2, width, height, side }
    pushGroup(kids.get(id)!, side, side === 'right' ? x + width + hGap : x - hGap, centerY)
  }

  return boxes
}
