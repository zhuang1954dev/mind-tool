import { isLightColor } from '../core/color'
import type { Tag } from '../core/model'
import { TAG_CHIP_CLASS, TAG_ROW_CLASS } from './nodeAppearance'

/** 節點內容下方的標籤膠囊：標籤顏色為底，文字依底色深淺為白或黑 */
export function TagChips({ tags }: { tags: Tag[] }) {
  if (tags.length === 0) return null
  return (
    <span className={TAG_ROW_CLASS}>
      {tags.map((tag) => (
        <span key={tag.id} className={TAG_CHIP_CLASS} style={{ background: tag.color, color: isLightColor(tag.color) ? '#1a202c' : '#ffffff' }}>
          {tag.name}
        </span>
      ))}
    </span>
  )
}
