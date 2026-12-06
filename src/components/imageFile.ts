import type { ImageSegment } from '../core/model'

const MAX_EDGE = 1600
const DEFAULT_IMAGE_WIDTH = 240

interface PreparedImage {
  blob: Blob
  width: number
  height: number
}

/** 讀取圖片尺寸，長邊超過 MAX_EDGE 時縮小 */
async function prepareImage(blob: Blob): Promise<PreparedImage> {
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

/** 縮小並存入目前檔案，回傳圖片片段（預設顯示寬度） */
export async function storeImage(save: (blob: Blob) => Promise<string>, blob: Blob): Promise<ImageSegment> {
  const prepared = await prepareImage(blob)
  const assetId = await save(prepared.blob)
  const width = Math.min(prepared.width, DEFAULT_IMAGE_WIDTH)
  return { type: 'image', assetId, width, height: Math.round((prepared.height * width) / prepared.width) }
}
