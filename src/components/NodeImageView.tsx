import { useEffect, useState } from 'react'
import type { ImageSegment } from '../core/model'
import type { LoadImage } from './imageUrl'
import { imageUrl } from './imageUrl'

export function NodeImageView({ image, load }: { image: ImageSegment; load: LoadImage }) {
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
    <span
      className="mind-image inline-block align-middle [&>img]:pointer-events-none [&>img]:block [&>img]:h-full [&>img]:w-full"
      data-asset-id={image.assetId} style={{ width: image.width, height: image.height }}>
      {url && <img src={url} alt="" draggable={false} />}
    </span>
  )
}
