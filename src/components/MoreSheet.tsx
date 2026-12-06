import { useEffect } from 'react'
import './MoreSheet.css'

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
      <div className="panel-backdrop" onClick={onClose} />
      <div className="toolbar-panel more-sheet" role="dialog" aria-label="更多">
        <div className="panel-header">
          <span className="panel-heading">更多</span>
          <button type="button" className="panel-close" onClick={onClose}>
            關閉
          </button>
        </div>
        <div className="more-items">
          {items.map((item) => (
            <button key={item.label} type="button" className="more-item" disabled={item.disabled} onClick={item.run}>
              <span>{item.label}</span>
              <span className="more-item-detail">{item.detail}</span>
            </button>
          ))}
        </div>
      </div>
    </>
  )
}
