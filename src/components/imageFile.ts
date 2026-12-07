import type { ImageSegment } from '../core/model'

const MAX_EDGE = 1600
const DEFAULT_IMAGE_WIDTH = 40

interface PreparedImage {
  blob: Blob
  width: number
  height: number
}

/** 同步時每張圖片的大小上限（雲端每筆資料約 1 MB） */
export const MAX_IMAGE_BYTES = 900_000
const QUALITIES = [0.85, 0.7, 0.55, 0.4]
const SHRINK = 0.75

/** 依序降低 JPEG 畫質，仍太大就縮小尺寸，直到小於上限；encode(scale, quality) 產生圖片 */
export async function shrinkToFit(
  encode: (scale: number, quality: number) => Promise<Blob>,
  limit: number = MAX_IMAGE_BYTES,
): Promise<{ blob: Blob; scale: number }> {
  for (let scale = 1; ; scale *= SHRINK) {
    for (const quality of QUALITIES) {
      const blob = await encode(scale, quality)
      if (blob.size <= limit || scale < 0.05) return { blob, scale }
    }
  }
}

function draw(bitmap: ImageBitmap, width: number, height: number, background?: string) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (context && background) {
    context.fillStyle = background
    context.fillRect(0, 0, width, height)
  }
  context?.drawImage(bitmap, 0, 0, width, height)
  return canvas
}

const toBlob = (canvas: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality))

/** 讀取圖片尺寸，長邊超過 MAX_EDGE 時縮小；超過 MAX_IMAGE_BYTES 時轉為 JPEG 壓縮 */
async function prepareImage(blob: Blob): Promise<PreparedImage> {
  const bitmap = await createImageBitmap(blob)
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height))
  let width = Math.round(bitmap.width * scale)
  let height = Math.round(bitmap.height * scale)
  let result = blob
  if (scale < 1) {
    const type = blob.type === 'image/png' ? 'image/png' : 'image/jpeg'
    result = (await toBlob(draw(bitmap, width, height), type, 0.9)) ?? blob
  }
  if (result.size > MAX_IMAGE_BYTES) {
    const fitted = await shrinkToFit(async (shrink, quality) => {
      const canvas = draw(bitmap, Math.max(1, Math.round(width * shrink)), Math.max(1, Math.round(height * shrink)), '#fff')
      return (await toBlob(canvas, 'image/jpeg', quality)) ?? result
    })
    result = fitted.blob
    width = Math.max(1, Math.round(width * fitted.scale))
    height = Math.max(1, Math.round(height * fitted.scale))
  }
  bitmap.close()
  return { blob: result, width, height }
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
