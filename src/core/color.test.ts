import { describe, expect, it } from 'vitest'
import { formatColor, isColor, isLightColor, parseColor } from './color'

describe('parseColor', () => {
  it('#rrggbb 為不透明，統一小寫', () => {
    expect(parseColor('#3B5BDB')).toEqual({ hex: '#3b5bdb', alpha: 1 })
  })

  it('rgba 拆成 hex 與透明度', () => {
    expect(parseColor('rgba(59, 91, 219, 0.75)')).toEqual({ hex: '#3b5bdb', alpha: 0.75 })
    expect(parseColor('rgba(0,0,0,0)')).toEqual({ hex: '#000000', alpha: 0 })
  })

  it('不合法的值回傳 null', () => {
    for (const value of ['abc', '#fff', 'rgba(256, 0, 0, 1)', 'rgba(0, 0, 0, 2)', 'rgb(0, 0, 0)']) {
      expect(parseColor(value)).toBeNull()
      expect(isColor(value)).toBe(false)
    }
  })
})

describe('formatColor', () => {
  it('透明度 100% 存成 #rrggbb', () => {
    expect(formatColor({ hex: '#3B5BDB', alpha: 1 })).toBe('#3b5bdb')
  })

  it('透明度低於 100% 存成 rgba', () => {
    expect(formatColor({ hex: '#3b5bdb', alpha: 0.75 })).toBe('rgba(59, 91, 219, 0.75)')
    expect(formatColor({ hex: '#ffffff', alpha: 0 })).toBe('rgba(255, 255, 255, 0)')
  })

  it('透明度取到小數兩位，超出範圍時夾在 0～1', () => {
    expect(formatColor({ hex: '#000000', alpha: 0.333 })).toBe('rgba(0, 0, 0, 0.33)')
    expect(formatColor({ hex: '#000000', alpha: 1.5 })).toBe('#000000')
  })

  it('拆開再組回得到相同的值', () => {
    for (const value of ['#3b5bdb', 'rgba(59, 91, 219, 0.75)']) {
      expect(formatColor(parseColor(value)!)).toBe(value)
    }
  })
})

describe('isLightColor', () => {
  it('淺色底為 true，深色底為 false', () => {
    expect(isLightColor('#ffffff')).toBe(true)
    expect(isLightColor('#fefcbf')).toBe(true)
    expect(isLightColor('#e53e3e')).toBe(false)
    expect(isLightColor('#1a202c')).toBe(false)
  })

  it('透明度低時視為白底；不合法時為 false', () => {
    expect(isLightColor('rgba(26, 32, 44, 0.1)')).toBe(true)
    expect(isLightColor('nope')).toBe(false)
  })
})
