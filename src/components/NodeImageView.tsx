import { useEffect, useState } from 'react'
import type { NodeImage } from '../core/model'

export type LoadImage = (assetId: string) => Promise<Blob | undefined>

const urls = new Map<string, Promise<string | undefined>>()

function imageUrl(load: LoadImage, assetId: string): Promise<string | undefined> {
  let url = urls.get(assetId)
  if (!url) {
    url = load(assetId).then((blob) => (blob ? URL.createObjectURL(blob) : undefined))
    urls.set(assetId, url)
  }
  return url
}

export function NodeImageView({ image, load }: { image: NodeImage; load: LoadImage }) {
  const [loaded, setLoaded] = useState<{ assetId: string; url: string | undefined } | null>(null)

  useEffect(() => {
    let active = true
    void imageUrl(load, image.assetId).then((url) => {
      if (active) setLoaded({ assetId: image.assetId, url })
    })
    return () => {
      active = false
    }
  }, [load, image.assetId])

  const url = loaded?.assetId === image.assetId ? loaded.url : undefined
  return (
    <div className="mind-image" style={{ width: image.width, height: image.height }}>
      {url && <img src={url} alt="" draggable={false} />}
    </div>
  )
}
