import type { MindFile } from '../core/model'

export interface FileSummary {
  id: string
  title: string
  updatedAt: number
}

export interface Asset {
  id: string
  fileId: string
  blob: Blob
  updatedAt: number
}

export interface MindStorage {
  /** 依更新時間由新到舊排序 */
  listFiles(): Promise<FileSummary[]>
  getFile(id: string): Promise<MindFile | undefined>
  saveFile(file: MindFile): Promise<void>
  /** 一併刪除該檔案的圖片 */
  deleteFile(id: string): Promise<void>
  saveAsset(asset: Asset): Promise<void>
  getAsset(id: string): Promise<Asset | undefined>
}
