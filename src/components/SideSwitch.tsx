import { Icon } from './Icon'

/** 右側欄顯示：只有編輯面板、只有備註、上下並列 */
export type SideView = 'edit' | 'note' | 'both'

const VIEWS: [SideView, string][] = [
  ['edit', '編輯'],
  ['note', '備註'],
  ['both', '並列'],
]

/** 右側欄頂端的切換列（桌面編輯中）；✕ 關閉整個右側欄 */
export function SideSwitch({ view, onChange, onClose }: { view: SideView; onChange: (view: SideView) => void; onClose: () => void }) {
  return (
    <div className="flex h-11 flex-none items-center gap-2 border-b border-b-line-soft border-l border-l-line-soft bg-sidebar pr-2 pl-3 mobile:hidden">
      <div role="group" aria-label="右側欄顯示" className="flex flex-1 rounded-lg bg-segment p-0.75">
        {VIEWS.map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={view === value}
            className="h-7 flex-1 cursor-pointer rounded-md border-none bg-transparent font-family-inherit text-13 text-muted aria-pressed:bg-white aria-pressed:text-ink aria-pressed:shadow-segment"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onChange(value)}
          >
            {label}
          </button>
        ))}
      </div>
      <button
        type="button"
        aria-label="關閉右側欄"
        title="關閉（結束編輯並關閉備註）"
        className="flex size-9 cursor-pointer items-center justify-center rounded-lg border-none bg-transparent p-0 text-icon hover:bg-hover"
        onMouseDown={(e) => e.preventDefault()}
        onClick={onClose}
      >
        <Icon name="close" size={18} />
      </button>
    </div>
  )
}
