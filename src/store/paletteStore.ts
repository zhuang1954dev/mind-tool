import type { Palette, PaletteGroup } from '../core/palette'
import * as palette from '../core/palette'
import type { PaletteStorage } from '../storage/storage'

export interface PaletteStore {
  getState(): Palette
  subscribe(listener: () => void): () => void
  /** 讀取本機儲存的色票；比目前的舊時不套用 */
  load(): Promise<void>
  /** 套用其他裝置的色票：比目前的新才套用並存到本機 */
  applyRemote(next: Palette): void
  setColor(group: PaletteGroup, index: number, color: string): void
  reset(): void
}

export function createPaletteStore(storage: PaletteStorage, now: () => number = Date.now): PaletteStore {
  let state = palette.DEFAULT_PALETTE
  const listeners = new Set<() => void>()

  const set = (next: Palette, save: boolean) => {
    if (next === state) return
    state = next
    if (save) void storage.savePalette(next)
    for (const listener of listeners) listener()
  }

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    async load() {
      const saved = palette.parsePalette(await storage.getPalette())
      if (saved && saved.updatedAt > state.updatedAt) set(saved, false)
    },
    applyRemote(next) {
      if (next.updatedAt > state.updatedAt) set(next, true)
    },
    setColor: (group, index, color) => set(palette.setPaletteColor(state, group, index, color, now()), true),
    reset: () => set(palette.resetPalette(now()), true),
  }
}
