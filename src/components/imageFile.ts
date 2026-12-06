import type { NodeImage } from '../core/model'
import type { FileSession } from '../store/fileSession'

const MAX_EDGE = 1600
export const DEFAULT_IMAGE_WIDTH = 240

export interface PreparedImage {
  blob: Blob
  width: number
  height: number
}

/** 讀取圖片尺寸，長邊超過 MAX_EDGE 時縮小 */
export async function prepareImage(blob: Blob): Promise<PreparedImage> {
  const bitmap = await createImageBitmap(blob)
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height))
  const width = Math.round(bitmap.width * scale)
  const height = Math.round(bitmap.height * scale)
  if (scale === 1) {
    bitmap.close()
    return { blob, width, height }
  }
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()
  const type = blob.type === 'image/png' ? 'image/png' : 'image/jpeg'
  const resized = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.9))
  return { blob: resized ?? blob, width, height }
}

export function imageFromClipboard(data: DataTransfer | null): File | undefined {
  if (!data) return undefined
  for (const item of Array.from(data.items)) {
    if (item.kind === 'file' && item.type.startsWith('image/')) return item.getAsFile() ?? undefined
  }
  return undefined
}

/** 縮小並存入目前檔案，回傳節點圖片資料（預設顯示寬度） */
export async function storeImage(session: FileSession, blob: Blob): Promise<NodeImage> {
  const prepared = await prepareImage(blob)
  const assetId = await session.saveImage(prepared.blob)
  const width = Math.min(prepared.width, DEFAULT_IMAGE_WIDTH)
  return { assetId, width, height: Math.round((prepared.height * width) / prepared.width) }
}

/** 從系統剪貼簿讀取第一張圖片；瀏覽器不支援或沒有圖片時回傳 undefined */
export async function readClipboardImage(): Promise<Blob | undefined> {
  if (!navigator.clipboard?.read) return undefined
  for (const item of await navigator.clipboard.read()) {
    const type = item.types.find((t) => t.startsWith('image/'))
    if (type) return item.getType(type)
  }
  return undefined
}
