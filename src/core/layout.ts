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
    ids.reduce((sum, id) => sum + subtreeHeight(id), 0) + vGap * Math.max(0, ids.length - 1)

  const subtreeHeight = (id: string): number => {
    let height = heights.get(id)
    if (height === undefined) {
      height = Math.max(sizeOf(id).height, groupHeight(visibleChildren(id)))
      heights.set(id, height)
    }
    return height
  }

  // anchorX: left edge for the right side, right edge for the left side
  const placeGroup = (ids: string[], side: 'left' | 'right', anchorX: number, centerY: number) => {
    let top = centerY - groupHeight(ids) / 2
    for (const id of ids) {
      const height = subtreeHeight(id)
      placeNode(id, side, anchorX, top + height / 2)
      top += height + vGap
    }
  }

  const placeNode = (id: string, side: 'left' | 'right', anchorX: number, centerY: number) => {
    const { width, height } = sizeOf(id)
    const x = side === 'right' ? anchorX : anchorX - width
    boxes[id] = { x, y: centerY - height / 2, width, height, side }
    const childAnchor = side === 'right' ? x + width + hGap : x - hGap
    placeGroup(visibleChildren(id), side, childAnchor, centerY)
  }

  const rootId = canvas.rootId
  const root = sizeOf(rootId)
  boxes[rootId] = { x: -root.width / 2, y: -root.height / 2, ...root, side: 'root' }

  const children = visibleChildren(rootId)
  const rightCount = canvas.layout === 'mindmap' ? Math.ceil(children.length / 2) : children.length
  placeGroup(children.slice(0, rightCount), 'right', root.width / 2 + hGap, 0)
  placeGroup(children.slice(rightCount), 'left', -root.width / 2 - hGap, 0)

  return boxes
}
