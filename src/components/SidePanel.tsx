import type { ReactNode, Ref } from 'react'
import { Icon } from './Icon'

interface Props {
  title: string
  onClose: () => void
  /** 手機底部面板量測蓋住畫布高度用 */
  ref: Ref<HTMLElement>
  /** 手機改為全螢幕，關閉按鈕顯示「完成」（備註） */
  fullScreenOnMobile?: boolean
  children: ReactNode
}

const BOTTOM_SHEET =
  'mobile:absolute mobile:inset-x-0 mobile:bottom-0 mobile:z-21 mobile:max-h-[calc(var(--app-height,100vh)*0.6)] mobile:rounded-t-xl mobile:shadow-panel-up'
const FULL_SCREEN = 'mobile:fixed mobile:inset-x-0 mobile:top-[var(--app-top,0)] mobile:z-25 mobile:h-[var(--app-height,100vh)]'

/** 桌面右側欄（兩個面板時上下並列）；手機從底部展開或全螢幕 */
export function SidePanel({ title, onClose, ref, fullScreenOnMobile = false, children }: Props) {
  return (
    <aside
      ref={ref}
      aria-label={title}
      className={`flex min-h-0 w-80 flex-1 flex-col border-l border-l-line-soft bg-white not-first:border-t not-first:border-t-line-soft mobile:w-auto mobile:border-l-0 ${
        fullScreenOnMobile ? FULL_SCREEN : BOTTOM_SHEET
      }`}
    >
      <div className="flex h-12 flex-none items-center justify-between border-b border-b-divider pr-2 pl-4">
        <span className="text-15 font-semibold">{title}</span>
        <button
          type="button"
          aria-label={fullScreenOnMobile ? '完成' : '關閉面板'}
          title="關閉（Esc）"
          className={`flex size-9 cursor-pointer items-center justify-center rounded-lg border-none bg-transparent p-0 text-icon hover:bg-hover mobile:size-11 ${
            fullScreenOnMobile ? 'mobile:w-auto' : ''
          }`}
          onMouseDown={(e) => e.preventDefault()}
          onClick={onClose}
        >
          <span className={fullScreenOnMobile ? 'mobile:hidden' : ''}>
            <Icon name="close" size={18} />
          </span>
          {fullScreenOnMobile && <span className="hidden px-2 font-family-inherit text-15 font-semibold text-accent-strong mobile:inline">完成</span>}
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
    </aside>
  )
}
