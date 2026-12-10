import { useEffect, useState } from 'react'
import type { SyntheticEvent } from 'react'
import { createPortal } from 'react-dom'
import type { LoadImage } from './imageUrl'
import { imageUrl } from './imageUrl'

interface Props {
  assetId: string
  loadImage: LoadImage
  onClose: () => void
}

const stop = (e: SyntheticEvent) => e.stopPropagation()

/** 全螢幕預覽原圖；點任何地方或按 Esc 關閉 */
export function ImagePreview({ assetId, loadImage, onClose }: Props) {
  const [url, setUrl] = useState<string>()

  useEffect(() => {
    let active = true
    void imageUrl(loadImage, assetId).then((value) => {
      if (active) setUrl(value)
    })
    return () => {
      active = false
    }
  }, [loadImage, assetId])

  useEffect(() => {
    // 預覽開啟時按鍵不作用在後面的心智圖上
    const onKeyDown = (e: KeyboardEvent) => {
      e.stopPropagation()
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [onClose])

  return createPortal(
    <div
      className="fixed inset-0 z-30 box-border flex cursor-zoom-out items-center justify-center bg-overlay p-4"
      role="dialog"
      aria-label="圖片預覽"
      onPointerDown={stop}
      onPointerUp={stop}
      onDoubleClick={stop}
      onClick={(e) => {
        stop(e)
        onClose()
      }}
    >
      {url && <img className="max-h-full max-w-full object-contain" src={url} alt="" draggable={false} />}
      <button type="button" className="absolute top-3 right-3 min-h-9 cursor-pointer rounded-md border-none bg-white px-3.5 text-14 text-ink">
        關閉
      </button>
    </div>,
    document.body,
  )
}
