import { createContext, useContext, useSyncExternalStore } from 'react'
import type { Palette } from '../core/palette'
import type { PaletteStore } from '../store/paletteStore'

export const PaletteStoreContext = createContext<PaletteStore | null>(null)

export function usePaletteStore(): PaletteStore {
  const store = useContext(PaletteStoreContext)
  if (!store) throw new Error('缺少 PaletteStoreContext')
  return store
}

export function usePalette(): Palette {
  const store = usePaletteStore()
  return useSyncExternalStore(store.subscribe, store.getState)
}
