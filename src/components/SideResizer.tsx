import { useState } from 'react'

const MIN_WIDTH = 320
const CANVAS_MIN = 400
const KEY_STEP = 16

/** 不小於 320px，也不讓畫布小於 400px */
function clamp(width: number, side: HTMLElement) {
  const available = (side.parentElement?.clientWidth ?? Infinity) - CANVAS_MIN
  return Math.max(MIN_WIDTH, Math.min(width, available))
}

/** 右側欄左邊緣的分隔線（桌面）：拖曳或方向鍵調整寬度，雙擊恢復預設 */
export function SideResizer({ onChange }: { onChange: (width: number | null) => void }) {
  const [drag, setDrag] = useState<{ x: number; width: number } | null>(null)
  const sideOf = (el: HTMLElement) => el.parentElement as HTMLElement
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="調整右側欄寬度"
      title="拖曳調整寬度，雙擊恢復預設"
      tabIndex={0}
      className="absolute top-0 bottom-0 -left-1 z-10 w-2 cursor-col-resize touch-none outline-none hover:bg-accent/30 focus-visible:bg-accent/30 mobile:hidden"
      onMouseDown={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        setDrag({ x: e.clientX, width: sideOf(e.currentTarget).offsetWidth })
      }}
      onPointerMove={(e) => {
        if (drag) onChange(clamp(drag.width + drag.x - e.clientX, sideOf(e.currentTarget)))
      }}
      onPointerUp={() => setDrag(null)}
      onPointerCancel={() => setDrag(null)}
      onDoubleClick={() => onChange(null)}
      onKeyDown={(e) => {
        const step = e.key === 'ArrowLeft' ? KEY_STEP : e.key === 'ArrowRight' ? -KEY_STEP : 0
        if (!step) return
        e.preventDefault()
        const side = sideOf(e.currentTarget)
        onChange(clamp(side.offsetWidth + step, side))
      }}
    />
  )
}
