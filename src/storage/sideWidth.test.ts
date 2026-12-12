import { describe, expect, it } from 'vitest'
import { createSideWidthStorage } from './sideWidth'

function memoryStorage() {
  const map = new Map<string, string>()
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
    removeItem: (key: string) => void map.delete(key),
  }
}

describe('sideWidth', () => {
  it('沒有紀錄時為預設寬度', () => {
    expect(createSideWidthStorage(memoryStorage()).get()).toBeNull()
  })

  it('記住上次的寬度，取整數', () => {
    const backing = memoryStorage()
    createSideWidthStorage(backing).set(512.4)
    expect(createSideWidthStorage(backing).get()).toBe(512)
  })

  it('恢復預設時清除紀錄', () => {
    const backing = memoryStorage()
    const widths = createSideWidthStorage(backing)
    widths.set(500)
    widths.set(null)
    expect(widths.get()).toBeNull()
  })

  it('紀錄不正確時為預設寬度', () => {
    const backing = memoryStorage()
    backing.setItem('sprout-side-width', 'x')
    expect(createSideWidthStorage(backing).get()).toBeNull()
  })

  it('瀏覽器不允許存取時為預設寬度，寫入不出錯', () => {
    const fail = () => {
      throw new Error('denied')
    }
    const widths = createSideWidthStorage({ getItem: fail, setItem: fail, removeItem: fail })
    expect(() => widths.set(400)).not.toThrow()
    expect(widths.get()).toBeNull()
  })
})
