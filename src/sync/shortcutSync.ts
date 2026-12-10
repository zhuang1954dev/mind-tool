import { parseShortcutSettings } from '../core/shortcuts'
import type { ShortcutStore } from '../store/shortcutStore'
import type { ShortcutRemote } from './remote'

/**
 * 快捷鍵設定與雲端同步：整份設定以修改時間（updatedAt）較晚的為準。
 * 本機較新時上傳；離線時上傳失敗，等上線或收到雲端資料時再送。回傳停止同步的函式。
 */
export function connectShortcutSync(
  store: ShortcutStore,
  remote: ShortcutRemote,
  events: Pick<Window, 'addEventListener' | 'removeEventListener'> = window,
): () => void {
  let running = false
  let again = false

  const upload = async () => {
    if (running) {
      again = true
      return
    }
    running = true
    try {
      do {
        again = false
        const local = store.getState()
        if (local.updatedAt === 0) continue
        await remote.updateShortcutSettings((current) => {
          const saved = parseShortcutSettings(current)
          return saved && saved.updatedAt >= local.updatedAt ? undefined : local
        })
      } while (again)
    } catch {
      // 離線或寫入失敗：保留本機設定，之後再送
    } finally {
      running = false
    }
  }

  const unsubscribe = store.subscribe(() => void upload())
  const unwatch = remote.watchShortcutSettings(
    (value) => {
      const settings = parseShortcutSettings(value)
      if (settings) store.applyRemote(settings)
      void upload()
    },
    () => undefined,
  )
  const onOnline = () => void upload()
  events.addEventListener('online', onOnline)

  return () => {
    unsubscribe()
    unwatch()
    events.removeEventListener('online', onOnline)
  }
}
