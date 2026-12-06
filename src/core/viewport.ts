export interface Viewport {
  x: number
  y: number
  scale: number
}

export interface Point {
  x: number
  y: number
}

export const MIN_SCALE = 0.2
export const MAX_SCALE = 3

export function clampScale(scale: number): number {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale))
}

export function zoomAt(viewport: Viewport, factor: number, point: Point): Viewport {
  const scale = clampScale(viewport.scale * factor)
  const k = scale / viewport.scale
  return {
    scale,
    x: point.x - (point.x - viewport.x) * k,
    y: point.y - (point.y - viewport.y) * k,
  }
}

function distance([a, b]: [Point, Point]): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

function midpoint([a, b]: [Point, Point]): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}

export function pinch(start: Viewport, from: [Point, Point], to: [Point, Point]): Viewport {
  const startDistance = distance(from)
  const ratio = startDistance > 0 ? distance(to) / startDistance : 1
  const scale = clampScale(start.scale * ratio)
  const k = scale / start.scale
  const m0 = midpoint(from)
  const m1 = midpoint(to)
  return {
    scale,
    x: m1.x - (m0.x - start.x) * k,
    y: m1.y - (m0.y - start.y) * k,
  }
}
