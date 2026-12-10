import { describe, expect, it } from 'vitest'
import { createGuestModeStorage } from './guestMode'

function memoryStorage() {
  const map = new Map<string, string>()
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
    removeItem: (key: string) => void map.delete(key),
  }
}

describe('guestMode', () => {
  it('預設未選擇免登入', () => {
    expect(createGuestModeStorage(memoryStorage()).isGuest()).toBe(false)
  })

  it('記住並清除免登入選擇', () => {
    const backing = memoryStorage()
    createGuestModeStorage(backing).setGuest(true)
    expect(createGuestModeStorage(backing).isGuest()).toBe(true)
    createGuestModeStorage(backing).setGuest(false)
    expect(createGuestModeStorage(backing).isGuest()).toBe(false)
  })

  it('瀏覽器不允許存取時視為未選擇', () => {
    const failing = {
      getItem: () => {
        throw new Error('denied')
      },
      setItem: () => {
        throw new Error('denied')
      },
      removeItem: () => {
        throw new Error('denied')
      },
    }
    const guest = createGuestModeStorage(failing)
    expect(() => guest.setGuest(true)).not.toThrow()
    expect(guest.isGuest()).toBe(false)
  })
})
