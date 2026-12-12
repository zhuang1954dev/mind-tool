import { useState } from 'react'
import { createSideWidthStorage } from '../storage/sideWidth'

const widthStorage = createSideWidthStorage()

/** 右側欄寬度：沿用這台裝置上次拖曳的寬度；null 為預設寬度 */
export function useSideWidth(): [number | null, (width: number | null) => void] {
  const [width, setWidth] = useState(() => widthStorage.get())
  return [
    width,
    (next) => {
      widthStorage.set(next)
      setWidth(next)
    },
  ]
}
