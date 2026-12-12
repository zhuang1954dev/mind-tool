import { useState } from 'react'
import type { EditPanelMode } from '../storage/editPanelMode'
import { createEditPanelModeStorage } from '../storage/editPanelMode'

const modeStorage = createEditPanelModeStorage()

/** 顯示模式：開啟時沿用這台裝置上次的選擇，切換時記住 */
export function usePanelMode(): [EditPanelMode, (mode: EditPanelMode) => void] {
  const [mode, setMode] = useState(() => modeStorage.get())
  return [
    mode,
    (next) => {
      modeStorage.set(next)
      setMode(next)
    },
  ]
}
