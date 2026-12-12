import { useEffect, useMemo, useState } from 'react'
import type { Measure } from '../core/layout'
import type { MindNode, Tag } from '../core/model'
import { nodeTags } from '../core/tags'
import { clearMeasureCache, measureNode } from './nodeAppearance'

const createMeasure = () => (node: MindNode, tagNames: readonly string[]) => measureNode(node, node.content, true, tagNames)

/** 回傳節點量測函式（含標籤膠囊）；字型載入完成或標籤清單改變時換成新的函式，讓版面重新量測 */
export function useNodeMeasure(tags: Record<string, Tag> | undefined): Measure {
  const [measure, setMeasure] = useState(createMeasure)
  useEffect(() => {
    const fonts = document.fonts
    if (!fonts) return
    const onLoaded = () => {
      clearMeasureCache()
      setMeasure(createMeasure)
    }
    fonts.addEventListener('loadingdone', onLoaded)
    return () => fonts.removeEventListener('loadingdone', onLoaded)
  }, [])
  return useMemo(() => (node: MindNode) => measure(node, nodeTags(tags, node).map((tag) => tag.name)), [measure, tags])
}
