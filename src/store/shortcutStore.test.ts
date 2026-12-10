import { describe, expect, it, vi } from 'vitest'
import type { ShortcutSettings } from '../core/shortcuts'
import { bindingsOf } from '../core/shortcuts'
import { createShortcutStore } from './shortcutStore'

function memoryStorage(initial?: ShortcutSettings) {
  let saved = initial
  return {
    getShortcutSettings: vi.fn(async () => saved),
    saveShortcutSettings: vi.fn(async (settings: ShortcutSettings) => {
      saved = settings
    }),
    get saved() {
      return saved
    },
  }
}

describe('快捷鍵設定 store', () => {
  it('讀取已儲存的設定並通知', async () => {
    const storage = memoryStorage({ bindings: { undo: [] }, updatedAt: 1 })
    const store = createShortcutStore(storage)
    const listener = vi.fn()
    store.subscribe(listener)
    await store.load()
    expect(bindingsOf(store.getState(), 'undo')).toEqual([])
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('修改後立即生效並儲存', () => {
    const storage = memoryStorage()
    const store = createShortcutStore(storage, () => 7)
    expect(store.add('addChild', 'Mod+Enter')).toEqual({ ok: true })
    expect(bindingsOf(store.getState(), 'addChild')).toEqual(['Tab', 'Mod+Enter'])
    expect(storage.saved).toEqual({ bindings: { addChild: ['Tab', 'Mod+Enter'] }, updatedAt: 7 })
  })

  it('驗證失敗時不改變也不儲存', () => {
    const storage = memoryStorage()
    const store = createShortcutStore(storage)
    expect(store.add('addChild', 'Enter')).toEqual({ ok: false, reason: 'conflict', action: 'addSibling' })
    expect(storage.saveShortcutSettings).not.toHaveBeenCalled()
  })

  it('移除、單項與全部恢復預設', () => {
    const storage = memoryStorage()
    const store = createShortcutStore(storage, () => 3)
    store.remove('deleteNode', 'Backspace')
    expect(bindingsOf(store.getState(), 'deleteNode')).toEqual(['Delete'])
    store.reset('deleteNode')
    expect(bindingsOf(store.getState(), 'deleteNode')).toEqual(['Delete', 'Backspace'])
    store.remove('undo', 'Mod+Z')
    store.resetAll()
    expect(store.getState()).toEqual({ bindings: {}, updatedAt: 3 })
  })

  it('其他裝置的設定比較新才套用並存到本機', () => {
    const storage = memoryStorage()
    const store = createShortcutStore(storage, () => 5)
    store.remove('undo', 'Mod+Z')
    store.applyRemote({ bindings: {}, updatedAt: 4 })
    expect(bindingsOf(store.getState(), 'undo')).toEqual([])
    store.applyRemote({ bindings: { redo: [] }, updatedAt: 6 })
    expect(store.getState()).toEqual({ bindings: { redo: [] }, updatedAt: 6 })
    expect(storage.saved).toEqual({ bindings: { redo: [] }, updatedAt: 6 })
  })

  it('讀取完成前已修改時不被舊設定覆蓋', async () => {
    const storage = memoryStorage({ bindings: { undo: [] }, updatedAt: 1 })
    const store = createShortcutStore(storage, () => 2)
    const loading = store.load()
    store.remove('redo', 'Mod+Shift+Z')
    await loading
    expect(bindingsOf(store.getState(), 'undo')).toEqual(['Mod+Z'])
    expect(bindingsOf(store.getState(), 'redo')).toEqual([])
  })
})
