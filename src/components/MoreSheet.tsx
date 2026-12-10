import { useEffect } from 'react'
import { panelBackdrop, panelClose, panelHeader, panelHeading, toolbarButtonBase, toolbarPanel } from './ui'

export interface MoreItem {
  label: string
  detail: string
  run: () => void
  disabled?: boolean
}

export function MoreSheet({ items, onClose }: { items: MoreItem[]; onClose: () => void }) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  return (
    <>
      <div className={panelBackdrop} onClick={onClose} />
      <div className={toolbarPanel} role="dialog" aria-label="更多">
        <div className={`flex ${panelHeader}`}>
          <span className={panelHeading}>更多</span>
          <button type="button" className={panelClose} onClick={onClose}>
            關閉
          </button>
        </div>
        <div className="flex flex-col gap-1.5 px-3 py-2.5">
          {items.map((item) => (
            <button key={item.label} type="button" className={`${toolbarButtonBase} flex min-h-11 items-center justify-between gap-3 px-3.5 py-0 text-15`}
              disabled={item.disabled} onClick={item.run}>
              <span>{item.label}</span>
              <span className="overflow-hidden text-13 text-ellipsis whitespace-nowrap text-subtle">{item.detail}</span>
            </button>
          ))}
        </div>
      </div>
    </>
  )
}
