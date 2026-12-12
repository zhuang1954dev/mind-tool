const KEY = 'sprout-edit-panel-mode'

/** 編輯面板的顯示模式：原始碼、渲染結果、兩者 */
export type EditPanelMode = 'source' | 'render' | 'both'

const MODES: readonly EditPanelMode[] = ['source', 'render', 'both']
const DEFAULT_MODE: EditPanelMode = 'both'

/** 記住這台裝置上次使用的編輯面板模式（不跨裝置同步） */
export interface EditPanelModeStorage {
  get(): EditPanelMode
  set(mode: EditPanelMode): void
}

/** 沒有紀錄、紀錄不正確或瀏覽器不允許存取時為「兩者」；寫入失敗則忽略 */
export function createEditPanelModeStorage(
  storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage,
): EditPanelModeStorage {
  return {
    get() {
      try {
        const value = storage.getItem(KEY)
        return MODES.find((mode) => mode === value) ?? DEFAULT_MODE
      } catch {
        return DEFAULT_MODE
      }
    },
    set(mode) {
      try {
        storage.setItem(KEY, mode)
      } catch {
        // 無法記住時，下次開啟使用預設模式
      }
    },
  }
}
