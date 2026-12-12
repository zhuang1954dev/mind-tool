const KEY = 'sprout-side-width'

/** 記住這台裝置上次拖曳的右側欄寬度（不跨裝置同步）；null 為預設寬度 */
export interface SideWidthStorage {
  get(): number | null
  set(width: number | null): void
}

/** 沒有紀錄、紀錄不正確或瀏覽器不允許存取時為 null；寫入失敗則忽略 */
export function createSideWidthStorage(
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = localStorage,
): SideWidthStorage {
  return {
    get() {
      try {
        const width = Number(storage.getItem(KEY) ?? NaN)
        return Number.isFinite(width) && width > 0 ? width : null
      } catch {
        return null
      }
    },
    set(width) {
      try {
        if (width === null) storage.removeItem(KEY)
        else storage.setItem(KEY, String(Math.round(width)))
      } catch {
        // 無法記住時，下次開啟使用預設寬度
      }
    },
  }
}
