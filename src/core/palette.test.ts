import { describe, expect, it } from 'vitest'
import { DEFAULT_PALETTE, isDefaultPalette, parsePalette, resetPalette, setPaletteColor } from './palette'

describe('palette', () => {
  it('替換一組中的一個顏色，另一組不變，更新時間改為現在', () => {
    const next = setPaletteColor(DEFAULT_PALETTE, 'light', 2, '#123456', 10)
    expect(next.light[2]).toBe('#123456')
    expect(next.light.filter((c, i) => c !== DEFAULT_PALETTE.light[i])).toHaveLength(1)
    expect(next.dark).toBe(DEFAULT_PALETTE.dark)
    expect(next.updatedAt).toBe(10)
    expect(isDefaultPalette(next)).toBe(false)
  })

  it('不合法的顏色、超出範圍的位置、相同顏色都不變', () => {
    expect(setPaletteColor(DEFAULT_PALETTE, 'dark', 0, 'abc', 10)).toBe(DEFAULT_PALETTE)
    expect(setPaletteColor(DEFAULT_PALETTE, 'dark', 8, '#123456', 10)).toBe(DEFAULT_PALETTE)
    expect(setPaletteColor(DEFAULT_PALETTE, 'dark', 0, DEFAULT_PALETTE.dark[0], 10)).toBe(DEFAULT_PALETTE)
  })

  it('恢復預設：兩組回到預設色，更新時間改為現在', () => {
    const changed = setPaletteColor(DEFAULT_PALETTE, 'dark', 0, 'rgba(0, 0, 0, 0.5)', 10)
    const reset = resetPalette(20)
    expect(isDefaultPalette(changed)).toBe(false)
    expect(isDefaultPalette(reset)).toBe(true)
    expect(reset.updatedAt).toBe(20)
  })

  it('parsePalette：兩組都是 8 個合法顏色才接受', () => {
    expect(parsePalette({ ...DEFAULT_PALETTE, updatedAt: 5 })).toEqual({ ...DEFAULT_PALETTE, updatedAt: 5 })
    expect(parsePalette({ ...DEFAULT_PALETTE, light: DEFAULT_PALETTE.light.slice(1) })).toBeUndefined()
    expect(parsePalette({ ...DEFAULT_PALETTE, dark: [...DEFAULT_PALETTE.dark.slice(1), 'abc'] })).toBeUndefined()
    expect(parsePalette({ light: DEFAULT_PALETTE.light, dark: DEFAULT_PALETTE.dark })).toBeUndefined()
    expect(parsePalette(null)).toBeUndefined()
  })
})
