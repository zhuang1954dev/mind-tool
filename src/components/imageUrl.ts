export type LoadImage = (assetId: string) => Promise<Blob | undefined>

const urls = new Map<string, Promise<string | undefined>>()

/** 圖片的 object URL，同一張圖只建立一次 */
export function imageUrl(load: LoadImage, assetId: string): Promise<string | undefined> {
  let url = urls.get(assetId)
  if (!url) {
    url = load(assetId).then((blob) => (blob ? URL.createObjectURL(blob) : undefined))
    urls.set(assetId, url)
  }
  return url
}
