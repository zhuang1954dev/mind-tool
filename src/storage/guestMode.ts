const KEY = 'mind-tool-guest'

/** 記住這台裝置是否選擇免登入使用 */
export interface GuestModeStorage {
  isGuest(): boolean
  setGuest(guest: boolean): void
}

/** 瀏覽器不允許存取時視為未選擇，寫入失敗則忽略 */
export function createGuestModeStorage(
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = localStorage,
): GuestModeStorage {
  return {
    isGuest() {
      try {
        return storage.getItem(KEY) === '1'
      } catch {
        return false
      }
    },
    setGuest(guest) {
      try {
        if (guest) storage.setItem(KEY, '1')
        else storage.removeItem(KEY)
      } catch {
        // 無法記住時，下次開啟顯示登入畫面
      }
    },
  }
}
