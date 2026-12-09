import { describe, expect, it } from 'vitest'
import { sanitizeStyle } from './nodeStyle'

describe('sanitizeStyle', () => {
  it('保留合法欄位', () => {
    const style = { background: '#FED7D7', color: '#1a202c', fontSize: 20, shape: 'ellipse' }
    expect(sanitizeStyle(style)).toEqual(style)
  })

  it('捨棄含 CSS url() 或非 #rrggbb 的顏色', () => {
    expect(
      sanitizeStyle({ background: 'url(https://example.com/t)', color: 'red; background: url(x)' }),
    ).toEqual({})
    expect(sanitizeStyle({ background: '#fff', color: '#12345g' })).toEqual({})
  })

  it('捨棄不合法的字級與形狀', () => {
    expect(sanitizeStyle({ fontSize: '20px', shape: 'star' })).toEqual({})
    expect(sanitizeStyle({ fontSize: Infinity })).toEqual({})
    expect(sanitizeStyle({ fontSize: 0 })).toEqual({})
  })

  it('捨棄未知欄位，非物件回傳空樣式', () => {
    expect(sanitizeStyle({ backgroundImage: 'url(x)', color: '#ffffff' })).toEqual({ color: '#ffffff' })
    expect(sanitizeStyle(null)).toEqual({})
    expect(sanitizeStyle('x')).toEqual({})
  })
})
