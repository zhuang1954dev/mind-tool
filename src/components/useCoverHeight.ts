import type { RefObject } from 'react'
import { useLayoutEffect } from 'react'

const MOBILE_QUERY = '(max-width: 640px)'

/** 手機底部面板開啟時回報蓋住畫布的高度，關閉時回報 0 */
export function useCoverHeight(ref: RefObject<HTMLElement | null>, onCoverChange: (height: number) => void) {
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || !window.matchMedia(MOBILE_QUERY).matches) return
    const observer = new ResizeObserver(() => onCoverChange(el.offsetHeight))
    observer.observe(el)
    return () => {
      observer.disconnect()
      onCoverChange(0)
    }
  }, [ref, onCoverChange])
}
