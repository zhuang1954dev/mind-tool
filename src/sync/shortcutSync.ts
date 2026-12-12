import { parseShortcutSettings } from '../core/shortcuts'
import type { ShortcutStore } from '../store/shortcutStore'
import type { ShortcutRemote } from './remote'
import { connectSettingsSync } from './settingsSync'

/** 快捷鍵設定與雲端同步：整份設定以修改時間較晚的為準（見 connectSettingsSync）。回傳停止同步的函式 */
export function connectShortcutSync(
  store: ShortcutStore,
  remote: ShortcutRemote,
  events: Pick<Window, 'addEventListener' | 'removeEventListener'> = window,
): () => void {
  return connectSettingsSync(
    store,
    {
      watch: (onChange, onError) => remote.watchShortcutSettings(onChange, onError),
      update: (update) => remote.updateShortcutSettings(update),
    },
    parseShortcutSettings,
    events,
  )
}
