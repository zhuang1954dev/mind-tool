import { describe, expect, it, vi } from 'vitest'
import type { ShortcutSettings } from '../core/shortcuts'
import { bindingsOf } from '../core/shortcuts'
import { createShortcutStore } from '../store/shortcutStore'
import type { ShortcutRemote } from './remote'
import { connectShortcutSync } from './shortcutSync'

function memoryRemote(initial?: ShortcutSettings) {
  let doc: unknown = initial
  let offline = false
  let listener: ((value: unknown) => void) | null = null
  const remote: ShortcutRemote = {
    watchShortcutSettings(onChange) {
      listener = onChange
      onChange(doc)
      return () => (listener = null)
    },
    async updateShortcutSettings(update) {
      if (offline) throw new Error('offline')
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
      return doc
    },
    setOffline(value: boolean) {
      offline = value
    },
    /** 模擬其他裝置寫入 */
    push(settings: ShortcutSettings) {
      doc = settings
      listener?.(doc)
    },
  }
}

function setup(remoteInitial?: ShortcutSettings, now = () => 10) {
  const storage = { getShortcutSettings: vi.fn(async () => undefined), saveShortcutSettings: vi.fn(async () => {}) }
  const store = createShortcutStore(storage, now)
  const cloud = memoryRemote(remoteInitial)
  const events = new EventTarget()
  const stop = connectShortcutSync(store, cloud.remote, events)
  return { store, cloud, events, stop, storage }
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('快捷鍵設定同步', () => {
  it('雲端較新時套用到本機並存檔', async () => {
    const { store, storage } = setup({ bindings: { undo: [] }, updatedAt: 5 })
    await flush()
    expect(bindingsOf(store.getState(), 'undo')).toEqual([])
    expect(storage.saveShortcutSettings).toHaveBeenCalledWith({ bindings: { undo: [] }, updatedAt: 5 })
  })

  it('本機修改後上傳', async () => {
    const { store, cloud } = setup()
    store.remove('redo', 'Mod+Shift+Z')
    await flush()
    expect(cloud.doc).toEqual({ bindings: { redo: [] }, updatedAt: 10 })
  })

  it('沒有修改過的預設設定不上傳', async () => {
    const { cloud } = setup()
    await flush()
    expect(cloud.doc).toBeUndefined()
  })

  it('其他裝置的修改即時套用', async () => {
    const { store, cloud } = setup()
    cloud.push({ bindings: { addChild: ['Mod+J'] }, updatedAt: 20 })
    await flush()
    expect(bindingsOf(store.getState(), 'addChild')).toEqual(['Mod+J'])
  })

  it('兩邊都修改時以修改時間較晚的為準', async () => {
    let time = 10
    const { store, cloud } = setup(undefined, () => time)
    cloud.setOffline(true)
    store.remove('undo', 'Mod+Z')
    await flush()
    cloud.push({ bindings: { redo: [] }, updatedAt: 30 })
    await flush()
    expect(store.getState()).toEqual({ bindings: { redo: [] }, updatedAt: 30 })
    time = 40
    cloud.setOffline(false)
    store.remove('addChild', 'Tab')
    await flush()
    expect(cloud.doc).toEqual({ bindings: { redo: [], addChild: [] }, updatedAt: 40 })
  })

  it('離線時的修改在上線後上傳', async () => {
    const { store, cloud, events } = setup()
    cloud.setOffline(true)
    store.remove('undo', 'Mod+Z')
    await flush()
    expect(cloud.doc).toBeUndefined()
    cloud.setOffline(false)
    events.dispatchEvent(new Event('online'))
    await flush()
    expect(cloud.doc).toEqual({ bindings: { undo: [] }, updatedAt: 10 })
  })

  it('雲端資料格式不符時不套用', async () => {
    const { store, cloud } = setup()
    cloud.push({ bindings: 'bad', updatedAt: 50 } as unknown as ShortcutSettings)
    await flush()
    expect(store.getState().updatedAt).toBe(0)
  })
})
