import type { SettingsRemote } from './remote'

/** 可同步的個人設定（快捷鍵、色票）：整份以 updatedAt 較晚的為準 */
export interface SyncedSettingsStore<T extends { updatedAt: number }> {
  getState(): T
  subscribe(listener: () => void): () => void
  /** 比目前的新才套用 */
  applyRemote(settings: T): void
}

/**
 * 個人設定與雲端同步：整份設定以修改時間（updatedAt）較晚的為準。
 * 本機較新時上傳；離線時上傳失敗，等上線或收到雲端資料時再送。回傳停止同步的函式。
 */
export function connectSettingsSync<T extends { updatedAt: number }>(
  store: SyncedSettingsStore<T>,
  remote: SettingsRemote<T>,
  parse: (value: unknown) => T | undefined,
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
        await remote.update((current) => {
          const saved = parse(current)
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
  const unwatch = remote.watch(
    (value) => {
      const settings = parse(value)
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
