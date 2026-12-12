import { describe, expect, it } from 'vitest'
import type { Palette } from '../core/palette'
import { DEFAULT_PALETTE, parsePalette } from '../core/palette'
import { createPaletteStore } from '../store/paletteStore'
import type { SettingsRemote } from './remote'
import { connectSettingsSync } from './settingsSync'

function memoryRemote(initial?: unknown) {
  let doc: unknown = initial
  let listener: ((value: unknown) => void) | null = null
  const remote: SettingsRemote<Palette> = {
    watch(onChange) {
      listener = onChange
      onChange(doc)
      return () => (listener = null)
    },
    async update(update) {
      const next = update(doc)
      if (next) {
        doc = next
        listener?.(doc)
      }
    },
  }
  return {
    remote,
    get doc() {
      return doc as Palette | undefined
    },
    /** 模擬其他裝置寫入 */
    push(value: unknown) {
      doc = value
      listener?.(doc)
    },
  }
}

const events = { addEventListener: () => {}, removeEventListener: () => {} }
const storage = () => ({ getPalette: async () => undefined, savePalette: async () => {} })
const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('connectSettingsSync（色票）', () => {
  it('本機替換色票後上傳', async () => {
    const remote = memoryRemote()
    const store = createPaletteStore(storage(), () => 10)
    connectSettingsSync(store, remote.remote, parsePalette, events)
    store.setColor('light', 0, '#123456')
    await flush()
    expect(remote.doc?.light[0]).toBe('#123456')
  })

  it('其他裝置的色票較新時套用到本機', async () => {
    const remote = memoryRemote()
    const store = createPaletteStore(storage(), () => 10)
    connectSettingsSync(store, remote.remote, parsePalette, events)
    remote.push({ ...DEFAULT_PALETTE, dark: ['#654321', ...DEFAULT_PALETTE.dark.slice(1)], updatedAt: 20 })
    expect(store.getState().dark[0]).toBe('#654321')
  })

  it('兩邊同時修改：整份以較晚的為準，不逐色合併', async () => {
    const remote = memoryRemote({ ...DEFAULT_PALETTE, light: ['#111111', ...DEFAULT_PALETTE.light.slice(1)], updatedAt: 5 })
    const store = createPaletteStore(storage(), () => 10)
    store.setColor('dark', 0, '#222222')
    connectSettingsSync(store, remote.remote, parsePalette, events)
    await flush()
    expect(store.getState().light[0]).toBe(DEFAULT_PALETTE.light[0])
    expect(remote.doc?.dark[0]).toBe('#222222')
    expect(remote.doc?.light[0]).toBe(DEFAULT_PALETTE.light[0])
  })

  it('雲端資料損壞時忽略，並以本機色票覆蓋', async () => {
    const remote = memoryRemote({ light: ['abc'], dark: [], updatedAt: 99 })
    const store = createPaletteStore(storage(), () => 10)
    store.setColor('light', 1, '#333333')
    connectSettingsSync(store, remote.remote, parsePalette, events)
    await flush()
    expect(store.getState().light[1]).toBe('#333333')
    expect(remote.doc?.light[1]).toBe('#333333')
  })
})
