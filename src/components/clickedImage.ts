import { imageIndex } from '../core/content'
import type { Segment } from '../core/model'

/** 渲染結果中點到的圖片在內容中的位置；沒有點到圖片時為 null */
export function clickedImage(pane: Element, target: EventTarget, content: Segment[]): number | null {
  const image = target instanceof Element ? target.closest('.mind-image') : null
  if (!image) return null
  const index = imageIndex(content, [...pane.querySelectorAll('.mind-image')].indexOf(image))
  return index < 0 ? null : index
}
