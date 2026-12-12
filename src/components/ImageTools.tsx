import { useState } from 'react'
import { MAX_IMAGE_WIDTH, MIN_IMAGE_WIDTH } from '../core/content'
import type { ImageSegment } from '../core/model'
import { Icon } from './Icon'
import { panelButton } from './ui'

interface Props {
  image: ImageSegment
  onResize: (width: number) => void
  onPreview: () => void
  onDelete: () => void
  onClose: () => void
}

/** 渲染結果中點圖片後出現：寬度滑桿（放開時套用）、預覽、刪除 */
export function ImageTools({ image, onResize, onPreview, onDelete, onClose }: Props) {
  const [width, setWidth] = useState(image.width)
  const [applied, setApplied] = useState(image.width)
  // 寬度在外部改變（套用、復原）時跟著更新
  if (applied !== image.width) {
    setApplied(image.width)
    setWidth(image.width)
  }
  const commit = () => {
    if (width !== image.width) onResize(width)
  }
  const keep = (e: { preventDefault: () => void }) => e.preventDefault()
  return (
    <div
      role="group"
      aria-label="調整圖片"
      className="absolute inset-x-2 bottom-2 z-20 flex flex-wrap items-center gap-2 rounded-md border border-line bg-white p-2 shadow-panel"
    >
      <label className="flex min-w-40 flex-1 items-center gap-2 text-12 text-muted">
        <span className="w-20 flex-none">寬度 {width}px</span>
        <input
          type="range"
          aria-label="圖片寬度"
          className="min-w-0 flex-1 mobile:h-8"
          min={MIN_IMAGE_WIDTH}
          max={MAX_IMAGE_WIDTH}
          value={width}
          onChange={(e) => setWidth(Number(e.target.value))}
          onPointerUp={commit}
          onKeyUp={commit}
          onBlur={commit}
        />
      </label>
      <button type="button" className={panelButton} onMouseDown={keep} onClick={onPreview}>
        預覽
      </button>
      <button type="button" className={panelButton} onMouseDown={keep} onClick={onDelete}>
        刪除
      </button>
      <button
        type="button"
        aria-label="關閉圖片調整"
        className="flex size-8 cursor-pointer items-center justify-center rounded-md border-none bg-transparent p-0 text-icon hover:bg-hover mobile:size-10"
        onMouseDown={keep}
        onClick={onClose}
      >
        <Icon name="close" size={16} />
      </button>
    </div>
  )
}
