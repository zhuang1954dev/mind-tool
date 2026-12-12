import type { Point, Relation } from './model'

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

/** 關聯線的三次貝茲曲線：起點、兩個控制點、終點 */
export interface RelationCurve {
  start: Point
  c1: Point
  c2: Point
  end: Point
}

/** 自動弧線往旁邊彎的程度（兩端中心距離的比例） */
const BULGE = 0.25

function centerOf(rect: Rect): Point {
  return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }
}

/** 從矩形中心朝 toward 方向射出，與矩形邊框的交點 */
function edgePoint(rect: Rect, toward: Point): Point {
  const c = centerOf(rect)
  const dx = toward.x - c.x
  const dy = toward.y - c.y
  if (dx === 0 && dy === 0) return c
  const tx = dx === 0 ? Infinity : rect.width / 2 / Math.abs(dx)
  const ty = dy === 0 ? Infinity : rect.height / 2 / Math.abs(dy)
  const t = Math.min(tx, ty, 1)
  return { x: c.x + dx * t, y: c.y + dy * t }
}

/** 自動弧線的控制點，相對兩端節點中心的位移 */
function autoControls(from: Point, to: Point): { source: Point; target: Point } {
  const dx = to.x - from.x
  const dy = to.y - from.y
  // 垂直方向（往行進方向的左側彎）
  const px = dy * BULGE
  const py = -dx * BULGE
  return {
    source: { x: dx / 3 + px, y: dy / 3 + py },
    target: { x: -dx / 3 + px, y: -dy / 3 + py },
  }
}

/**
 * 計算關聯線的曲線。控制點以相對兩端節點中心的位移保存，
 * 所以節點移動或切換版面時，線的形狀跟著節點維持。
 */
export function relationCurve(
  source: Rect,
  target: Rect,
  relation: Pick<Relation, 'sourceControl' | 'targetControl'> = {},
): RelationCurve {
  const from = centerOf(source)
  const to = centerOf(target)
  const auto = autoControls(from, to)
  const s = relation.sourceControl ?? auto.source
  const t = relation.targetControl ?? auto.target
  const c1 = { x: from.x + s.x, y: from.y + s.y }
  const c2 = { x: to.x + t.x, y: to.y + t.y }
  return { start: edgePoint(source, c1), c1, c2, end: edgePoint(target, c2) }
}

export function curvePath({ start, c1, c2, end }: RelationCurve): string {
  return `M ${start.x} ${start.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${end.x} ${end.y}`
}

/** 箭頭三角形：尖端在 tip，方向從 from 指向 tip */
export function arrowPath(tip: Point, from: Point, size: number): string {
  const dx = tip.x - from.x
  const dy = tip.y - from.y
  const length = Math.hypot(dx, dy) || 1
  const ux = dx / length
  const uy = dy / length
  const baseX = tip.x - ux * size
  const baseY = tip.y - uy * size
  const half = size / 2
  return `M ${tip.x} ${tip.y} L ${baseX - uy * half} ${baseY + ux * half} L ${baseX + uy * half} ${baseY - ux * half} Z`
}

/** 曲線上比例 t（0＝起點、1＝終點）的位置 */
export function pointAt({ start, c1, c2, end }: RelationCurve, t: number): Point {
  const u = 1 - t
  const a = u * u * u
  const b = 3 * u * u * t
  const c = 3 * u * t * t
  const d = t * t * t
  return {
    x: a * start.x + b * c1.x + c * c2.x + d * end.x,
    y: a * start.y + b * c1.y + c * c2.y + d * end.y,
  }
}

const SAMPLES = 100

/** 曲線上離 point 最近的位置比例（0～1，取到小數兩位） */
export function nearestT(curve: RelationCurve, point: Point): number {
  let best = 0
  let bestDistance = Infinity
  for (let i = 0; i <= SAMPLES; i++) {
    const p = pointAt(curve, i / SAMPLES)
    const distance = (p.x - point.x) ** 2 + (p.y - point.y) ** 2
    if (distance < bestDistance) {
      bestDistance = distance
      best = i / SAMPLES
    }
  }
  return best
}

/** 把手位置（畫布座標）換算成要保存的控制點：相對節點中心的位移 */
export function controlFrom(rect: Rect, handle: Point): Point {
  return { x: handle.x - (rect.x + rect.width / 2), y: handle.y - (rect.y + rect.height / 2) }
}
