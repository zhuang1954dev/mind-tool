import { useEffect } from 'react'
import type { EditorStore } from '../store/editorStore'
import { currentCanvas, currentFile } from '../store/editorStore'
import { useEditorState } from '../store/useEditor'
import { addCanvas, deleteCanvas, renameCanvas, switchCanvas } from './canvasActions'

interface Props {
  store: EditorStore
  onClose: () => void
}

/** 手機的畫布列表：點選切換，可新增、重新命名、刪除 */
export function CanvasPanel({ store, onClose }: Props) {
  const state = useEditorState(store)
  const { canvases } = currentFile(state)
  const current = currentCanvas(state)

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      e.stopImmediatePropagation()
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [onClose])

  return (
    <>
      <div className="panel-backdrop" onClick={onClose} />
      <div className="file-panel" role="dialog" aria-label="畫布列表">
        <div className="panel-header">
          <span className="panel-heading">畫布</span>
          <button type="button" className="panel-close" onClick={onClose}>
            關閉
          </button>
        </div>
        <div className="file-actions">
          <button
            type="button"
            onClick={() => {
              addCanvas(store)
              onClose()
            }}
          >
            新增畫布
          </button>
        </div>
        <ul className="file-list">
          {canvases.map((canvas) => (
            <li
              key={canvas.id}
              className={canvas.id === current.id ? 'file-item is-current' : 'file-item'}
              onClick={() => {
                switchCanvas(store, canvas.id)
                onClose()
              }}
            >
              <div className="file-item-info">
                <div className="file-item-title">{canvas.title}</div>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  renameCanvas(store, canvas)
                }}
              >
                重新命名
              </button>
              <button
                type="button"
                disabled={canvases.length <= 1}
                onClick={(e) => {
                  e.stopPropagation()
                  deleteCanvas(store, canvas)
                }}
              >
                刪除
              </button>
            </li>
          ))}
        </ul>
      </div>
    </>
  )
}
