import { createContext, useContext } from 'react'
import type { ShortcutAction, ShortcutSettings } from '../core/shortcuts'
import { bindingsOf, formatCombo } from '../core/shortcuts'
import type { ShortcutStore } from '../store/shortcutStore'
import { useShortcutSettings } from '../store/useEditor'

export const ShortcutStoreContext = createContext<ShortcutStore | null>(null)

export function useShortcutStore(): ShortcutStore {
  const store = useContext(ShortcutStoreContext)
  if (!store) throw new Error('缺少 ShortcutStoreContext')
  return store
}

export function useShortcutKeys(): ShortcutSettings {
  return useShortcutSettings(useShortcutStore())
}

export const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgent)

export function comboLabel(combo: string): string {
  return formatCombo(combo, IS_MAC)
}

/** 按鈕提示：附上目前設定的第一組按鍵，沒有按鍵時只顯示名稱 */
export function withKey(label: string, settings: ShortcutSettings, action: ShortcutAction): string {
  const [first] = bindingsOf(settings, action)
  return first ? `${label}（${comboLabel(first)}）` : label
}
