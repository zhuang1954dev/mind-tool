import { useSyncExternalStore } from 'react'
import type { EditorState, EditorStore } from './editorStore'
import type { ShortcutSettings } from '../core/shortcuts'
import type { ShortcutStore } from './shortcutStore'

export function useEditorState(store: EditorStore): EditorState {
  return useSyncExternalStore(store.subscribe, store.getState)
}

export function useShortcutSettings(store: ShortcutStore): ShortcutSettings {
  return useSyncExternalStore(store.subscribe, store.getState)
}
