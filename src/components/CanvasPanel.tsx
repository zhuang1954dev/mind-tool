import { useEffect } from 'react'
import type { EditorStore } from '../store/editorStore'
import { currentCanvas, currentFile } from '../store/editorStore'
import { useEditorState } from '../store/useEditor'
import { addCanvas, deleteCanvas, renameCanvas, switchCanvas } from './canvasActions'
import { listPanel, panelBackdrop, panelButton, panelClose, panelHeader, panelHeading } from './ui'

const fileItem = 'flex cursor-pointer items-center gap-1.5 border-b border-b-divider px-2.5 py-2 mobile:px-3 mobile:py-2.5'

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
      <div className={panelBackdrop} onClick={onClose} />
      <div className={listPanel} role="dialog" aria-label="畫布列表">
        <div className={`flex ${panelHeader}`}>
          <span className={panelHeading}>畫布</span>
          <button type="button" className={panelClose} onClick={onClose}>
            關閉
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5 border-b border-b-line-soft px-2.5 py-2 mobile:px-3 mobile:py-2.5">
          <button
            type="button"
            className={panelButton}
            onClick={() => {
              addCanvas(store)
              onClose()
            }}
          >
            新增畫布
          </button>
        </div>
        <ul className="m-0 flex-1 list-none overflow-y-auto p-0">
          {canvases.map((canvas) => (
            <li
              key={canvas.id}
              className={canvas.id === current.id ? `${fileItem} bg-accent-soft` : `${fileItem} hover:bg-surface`}
              onClick={() => {
                switchCanvas(store, canvas.id)
                onClose()
              }}
            >
              <div className="min-w-0 flex-1">
                <div className="overflow-hidden text-ellipsis whitespace-nowrap">{canvas.title}</div>
              </div>
              <button
                type="button"
                className={panelButton}
                onClick={(e) => {
                  e.stopPropagation()
                  renameCanvas(store, canvas)
                }}
              >
                重新命名
              </button>
              <button
                type="button"
                className={panelButton}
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
