import { useEffect, useState } from 'react'
import type { MindNode } from '../core/model'
import { clearFormulaCache } from './formula'
import { measureNode } from './nodeAppearance'

const createMeasure = () => (node: MindNode) => measureNode(node)

/** 回傳節點量測函式；字型載入完成時換成新的函式，讓版面重新量測 */
export function useNodeMeasure() {
  const [measure, setMeasure] = useState(createMeasure)
  useEffect(() => {
    const fonts = document.fonts
    if (!fonts) return
    const onLoaded = () => {
      clearFormulaCache()
      setMeasure(createMeasure)
    }
    fonts.addEventListener('loadingdone', onLoaded)
    return () => fonts.removeEventListener('loadingdone', onLoaded)
  }, [])
  return measure
}
