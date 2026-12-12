import { describe, expect, it } from 'vitest'
import type { Palette } from '../core/palette'
import { DEFAULT_PALETTE } from '../core/palette'
import { createPaletteStore } from './paletteStore'

function memoryStorage(initial?: unknown) {
  let saved = initial as Palette | undefined
  return {
    getPalette: async () => saved,
    savePalette: async (p: Palette) => {
      saved = p
    },
    saved: () => saved,
  }
}

describe('paletteStore', () => {
  it('沒有設定時使用預設色票', async () => {
    const store = createPaletteStore(memoryStorage())
    await store.load()
    expect(store.getState()).toBe(DEFAULT_PALETTE)
  })

  it('替換顏色後存到本機，重新載入仍是修改後的值', async () => {
    const storage = memoryStorage()
    const store = createPaletteStore(storage, () => 10)
    store.setColor('dark', 1, '#123456')
    const reopened = createPaletteStore(storage)
    await reopened.load()
    expect(reopened.getState().dark[1]).toBe('#123456')
  })

  it('恢復預設後存到本機', () => {
    const storage = memoryStorage()
    const store = createPaletteStore(storage, () => 10)
    store.setColor('light', 0, '#123456')
    store.reset()
    expect(storage.saved()?.light).toEqual(DEFAULT_PALETTE.light)
    expect(storage.saved()?.updatedAt).toBe(10)
  })

  it('本機資料損壞時維持預設色票', async () => {
    const store = createPaletteStore(memoryStorage({ light: ['abc'], dark: [], updatedAt: 5 }))
    await store.load()
    expect(store.getState()).toBe(DEFAULT_PALETTE)
  })

  it('applyRemote：比目前的新才套用', () => {
    const store = createPaletteStore(memoryStorage(), () => 10)
    store.setColor('light', 0, '#123456')
    store.applyRemote({ ...DEFAULT_PALETTE, updatedAt: 5 })
    expect(store.getState().light[0]).toBe('#123456')
    store.applyRemote({ ...DEFAULT_PALETTE, updatedAt: 20 })
    expect(store.getState().light[0]).toBe(DEFAULT_PALETTE.light[0])
  })
})
