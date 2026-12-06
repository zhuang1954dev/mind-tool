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
