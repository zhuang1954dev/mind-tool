import { describe, expect, it } from 'vitest'
import { arrowPath, curvePath, relationCurve } from './relationPath'

const a = { x: 0, y: 0, width: 100, height: 40 }
const b = { x: 300, y: 0, width: 100, height: 40 }

describe('relationCurve', () => {
  it('自動弧線：兩端在節點邊框上，控制點往旁邊彎', () => {
    const curve = relationCurve(a, b)
    expect(curve.start.y).toBeLessThanOrEqual(20)
    expect(curve.start.y).toBeGreaterThanOrEqual(0)
    expect(curve.end.y).toBeGreaterThanOrEqual(0)
    // 水平往右連線時往上方彎
    expect(curve.c1.y).toBeLessThan(20)
    expect(curve.c2.y).toBeLessThan(20)
  })

  it('起點落在來源節點邊框上', () => {
    const { start } = relationCurve(a, b)
    const onEdge = start.x === 0 || start.x === 100 || start.y === 0 || start.y === 40
    expect(onEdge).toBe(true)
  })

  it('控制點以相對節點中心的位移保存，節點移動時形狀不變', () => {
    const relation = { sourceControl: { x: 10, y: -50 }, targetControl: { x: -10, y: 50 } }
    const before = relationCurve(a, b, relation)
    const moved = relationCurve({ ...a, x: 50, y: 100 }, { ...b, x: 350, y: 100 }, relation)
    expect(moved.c1).toEqual({ x: before.c1.x + 50, y: before.c1.y + 100 })
    expect(moved.c2).toEqual({ x: before.c2.x + 50, y: before.c2.y + 100 })
  })

  it('兩個控制點可以分開設定（S 形）', () => {
    const curve = relationCurve(a, b, { sourceControl: { x: 100, y: -80 }, targetControl: { x: -100, y: 80 } })
    expect(curve.c1).toEqual({ x: 150, y: -60 })
    expect(curve.c2).toEqual({ x: 250, y: 100 })
  })
})

describe('curvePath／arrowPath', () => {
  it('輸出 SVG 路徑', () => {
    expect(curvePath({ start: { x: 0, y: 0 }, c1: { x: 1, y: 1 }, c2: { x: 2, y: 2 }, end: { x: 3, y: 3 } })).toBe(
      'M 0 0 C 1 1, 2 2, 3 3',
    )
    expect(arrowPath({ x: 10, y: 0 }, { x: 0, y: 0 }, 4)).toBe('M 10 0 L 6 2 L 6 -2 Z')
  })
})
