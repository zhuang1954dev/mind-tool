import type { BindingCheck, ShortcutAction, ShortcutSettings } from '../core/shortcuts'
import * as shortcuts from '../core/shortcuts'
import type { ShortcutSettingsStorage } from '../storage/storage'

export interface ShortcutStore {
  getState(): ShortcutSettings
  subscribe(listener: () => void): () => void
  /** 讀取已儲存的設定；讀取前已經修改過時不覆蓋 */
  load(): Promise<void>
  /** 驗證通過才加入並儲存 */
  add(action: ShortcutAction, combo: string): BindingCheck
  remove(action: ShortcutAction, combo: string): void
  reset(action: ShortcutAction): void
  resetAll(): void
}

export function createShortcutStore(storage: ShortcutSettingsStorage, now: () => number = Date.now): ShortcutStore {
  let state = shortcuts.DEFAULT_SHORTCUT_SETTINGS
  let changed = false
  const listeners = new Set<() => void>()

  const set = (next: ShortcutSettings, save: boolean) => {
    if (next === state) return
    state = next
    if (save) {
      changed = true
      void storage.saveShortcutSettings(next)
    }
    for (const listener of listeners) listener()
  }

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    async load() {
      const saved = await storage.getShortcutSettings()
      if (saved && !changed) set(saved, false)
    },
    add(action, combo) {
      const { settings, check } = shortcuts.addBinding(state, action, combo, now())
      set(settings, true)
      return check
    },
    remove: (action, combo) => set(shortcuts.removeBinding(state, action, combo, now()), true),
    reset: (action) => set(shortcuts.resetAction(state, action, now()), true),
    resetAll: () => set(shortcuts.resetAll(now()), true),
  }
}
