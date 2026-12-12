import type { Folder, MindFile } from '../core/model'
import type { ShortcutSettings } from '../core/shortcuts'
import type { Asset } from '../storage/storage'

export type RemoteChange = { type: 'saved'; file: MindFile } | { type: 'deleted'; id: string }

/** 雲端資料存取（同步模組使用） */
export interface RemoteStore {
  /** 監聽雲端檔案：第一次回呼包含全部檔案，之後只有變動；回傳取消監聽的函式 */
  watchFiles(onChange: (changes: RemoteChange[]) => void, onError: (error: Error) => void): () => void
  /**
   * 以交易更新檔案：update 收到雲端目前的版本，回傳要寫入的版本（undefined 表示不寫入）；
   * 回傳寫入的版本，離線時失敗
   */
  updateFile(id: string, update: (current: MindFile | undefined) => MindFile | undefined): Promise<MindFile | undefined>
  /** 一併刪除該檔案的圖片 */
  deleteFile(id: string): Promise<void>
  saveAsset(asset: Asset): Promise<void>
  getAsset(id: string): Promise<Asset | undefined>
}

/** 雲端的快捷鍵設定（整份一個文件） */
/** 個人設定（例如色票）在雲端的一份文件 */
export interface SettingsRemote<T> {
  /** 監聽雲端設定：先回呼目前的內容（沒有時 undefined），之後每次變動再回呼；回傳取消監聽的函式 */
  watch(onChange: (settings: unknown) => void, onError: (error: Error) => void): () => void
  /** 以交易更新：update 收到雲端目前的內容，回傳要寫入的設定（undefined 表示不寫入）；離線時失敗 */
  update(update: (current: unknown) => T | undefined): Promise<void>
}

export interface ShortcutRemote {
  /** 監聽雲端設定：先回呼目前的內容（沒有時 undefined），之後每次變動再回呼；回傳取消監聽的函式 */
  watchShortcutSettings(onChange: (settings: unknown) => void, onError: (error: Error) => void): () => void
  /** 以交易更新：update 收到雲端目前的內容，回傳要寫入的設定（undefined 表示不寫入）；離線時失敗 */
  updateShortcutSettings(update: (current: unknown) => ShortcutSettings | undefined): Promise<void>
}

/** 雲端的資料夾變動；saved 的內容尚未驗證 */
export type FolderChange = { type: 'saved'; id: string; folder: unknown } | { type: 'deleted'; id: string }

/** 雲端資料夾存取（資料夾同步使用） */
export interface FolderRemote {
  /** 監聽雲端資料夾：第一次回呼包含全部資料夾，之後只有變動；回傳取消監聽的函式 */
  watchFolders(onChange: (changes: FolderChange[]) => void, onError: (error: Error) => void): () => void
  /** 以交易更新資料夾：update 收到雲端目前的內容，回傳要寫入的版本（undefined 表示不寫入）；回傳寫入的版本，離線時失敗 */
  updateFolder(id: string, update: (current: unknown) => Folder | undefined): Promise<Folder | undefined>
  deleteFolder(id: string): Promise<void>
}
