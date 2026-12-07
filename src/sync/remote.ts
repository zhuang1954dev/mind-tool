import type { MindFile } from '../core/model'
import type { Asset } from '../storage/storage'

export type RemoteChange = { type: 'saved'; file: MindFile } | { type: 'deleted'; id: string }

/** 雲端資料存取（同步模組使用） */
export interface RemoteStore {
  /** 監聽雲端檔案：第一次回呼包含全部檔案，之後只有變動；回傳取消監聽的函式 */
  watchFiles(onChange: (changes: RemoteChange[]) => void, onError: (error: Error) => void): () => void
  saveFile(file: MindFile): Promise<void>
  /** 一併刪除該檔案的圖片 */
  deleteFile(id: string): Promise<void>
  saveAsset(asset: Asset): Promise<void>
  getAsset(id: string): Promise<Asset | undefined>
}
