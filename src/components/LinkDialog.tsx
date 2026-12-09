import { useState } from 'react'
import type { FormEvent, KeyboardEvent, SyntheticEvent } from 'react'
import { createPortal } from 'react-dom'
import { normalizeUrl } from '../core/linkSyntax'
import './LinkDialog.css'

interface Props {
  label: string
  url: string
  /** 游標在既有連結中：可更新或移除 */
  editing: boolean
  onSubmit(label: string, url: string): void
  onRemove(): void
  onCancel(): void
}

export function LinkDialog({ label: initialLabel, url: initialUrl, editing, onSubmit, onRemove, onCancel }: Props) {
  const [label, setLabel] = useState(initialLabel)
  const [url, setUrl] = useState(initialUrl)
  const normalized = normalizeUrl(url)
  const invalid = url.trim() !== '' && normalized === null

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (normalized) onSubmit(label, normalized)
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return
    e.preventDefault()
    e.stopPropagation()
    onCancel()
  }

  // Portal 內的 React 事件仍會冒泡到畫布，在這裡攔下
  const stop = (e: SyntheticEvent) => e.stopPropagation()

  return createPortal(
    <div onPointerDown={stop} onPointerMove={stop} onPointerUp={stop} onClick={stop} onDoubleClick={stop} onKeyDown={stop}>
      <div className="link-backdrop" onMouseDown={(e) => e.preventDefault()} onClick={onCancel} />
      <form className="link-dialog" role="dialog" aria-label="連結" onSubmit={submit} onKeyDown={onKeyDown}>
        <div className="link-heading">{editing ? '修改連結' : '插入連結'}</div>
        <label className="link-field" htmlFor="link-label">
          顯示名稱
          <input
            id="link-label"
            value={label}
            autoFocus={initialLabel === ''}
            placeholder="留空時以網址為名稱"
            onChange={(e) => setLabel(e.target.value)}
          />
        </label>
        <label className="link-field" htmlFor="link-url">
          網址
          <input
            id="link-url"
            value={url}
            autoFocus={initialLabel !== ''}
            inputMode="url"
            autoCapitalize="off"
            autoCorrect="off"
            placeholder="https://"
            aria-invalid={invalid}
            onChange={(e) => setUrl(e.target.value)}
          />
        </label>
        {invalid && <p className="link-error">只接受 http://、https://、mailto: 開頭的網址</p>}
        <div className="link-actions">
          {editing && (
            <button type="button" className="link-remove" onClick={onRemove}>
              移除連結
            </button>
          )}
          <button type="button" onClick={onCancel}>
            取消
          </button>
          <button type="submit" className="link-primary" disabled={normalized === null}>
            {editing ? '更新' : '插入'}
          </button>
        </div>
      </form>
    </div>,
    document.body,
  )
}
