const KEY = 'sprout-expanded-folders'

/** 記住這台裝置上展開的資料夾（不跨裝置同步） */
export interface FolderExpandedStorage {
  get(): Set<string>
  set(ids: ReadonlySet<string>): void
}

/** 沒有紀錄、紀錄不正確或瀏覽器不允許存取時為全部收合；寫入失敗則忽略 */
export function createFolderExpandedStorage(
  storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage,
): FolderExpandedStorage {
  return {
    get() {
      try {
        const value: unknown = JSON.parse(storage.getItem(KEY) ?? '[]')
        return new Set(Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : [])
      } catch {
        return new Set()
      }
    },
    set(ids) {
      try {
        storage.setItem(KEY, JSON.stringify([...ids]))
      } catch {
        // 無法記住時，下次開啟全部收合
      }
    },
  }
}
