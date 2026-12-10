import type { ReactNode, Ref } from 'react'
import { Icon } from './Icon'

interface Props {
  title: string
  onClose: () => void
  /** 手機底部面板量測蓋住畫布高度用 */
  ref: Ref<HTMLElement>
  children: ReactNode
}

/** 桌面右側欄；手機從底部展開 */
export function SidePanel({ title, onClose, ref, children }: Props) {
  return (
    <aside
      ref={ref}
      aria-label={title}
      className="flex w-80 flex-none flex-col border-l border-l-line-soft bg-white mobile:absolute mobile:inset-x-0 mobile:bottom-0 mobile:z-21 mobile:max-h-[calc(var(--app-height,100vh)*0.6)] mobile:w-auto mobile:rounded-t-xl mobile:border-l-0 mobile:shadow-panel-up"
    >
      <div className="flex h-12 flex-none items-center justify-between border-b border-b-divider pr-2 pl-4">
        <span className="text-15 font-semibold">{title}</span>
        <button
          type="button"
          aria-label="關閉面板"
          title="關閉（Esc）"
          className="flex size-9 cursor-pointer items-center justify-center rounded-lg border-none bg-transparent p-0 text-icon hover:bg-hover mobile:size-11"
          onMouseDown={(e) => e.preventDefault()}
          onClick={onClose}
        >
          <Icon name="close" size={18} />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
    </aside>
  )
}
