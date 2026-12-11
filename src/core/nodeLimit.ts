import type { Canvas, MindFile } from './model'

/** 每張畫布最多的節點數 */
export const MAX_CANVAS_NODES = 1500

export const NODE_LIMIT_TEXT = `每張畫布最多 ${MAX_CANVAS_NODES} 個節點`

export function canvasWithinLimit(canvas: Canvas): boolean {
  return Object.keys(canvas.nodes).length <= MAX_CANVAS_NODES
}

export function fileWithinLimit(file: MindFile): boolean {
  return file.canvases.every(canvasWithinLimit)
}
