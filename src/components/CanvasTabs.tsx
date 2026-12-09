import type { EditorStore } from '../store/editorStore'
import { currentCanvas, currentFile } from '../store/editorStore'
import { useEditorState } from '../store/useEditor'
import { addCanvas, deleteCanvas, renameCanvas, switchCanvas } from './canvasActions'
import './CanvasTabs.css'

/** 桌面的畫布分頁：點選切換、雙擊改名；手機改用「更多」→「畫布」 */
export function CanvasTabs({ store }: { store: EditorStore }) {
  const state = useEditorState(store)
  const { canvases } = currentFile(state)
  const current = currentCanvas(state)

  return (
    <div className="canvas-tabs" role="tablist" aria-label="畫布">
      <div className="canvas-tab-list">
        {canvases.map((canvas) => (
          <button
            key={canvas.id}
            type="button"
            role="tab"
            aria-selected={canvas.id === current.id}
            className="canvas-tab"
            title={`${canvas.title}（雙擊改名）`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => switchCanvas(store, canvas.id)}
            onDoubleClick={() => renameCanvas(store, canvas)}
          >
            {canvas.title}
          </button>
        ))}
        <button
          type="button"
          className="canvas-tab-add"
          title="新增畫布"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => addCanvas(store)}
        >
          ＋
        </button>
      </div>
      <div className="canvas-tab-actions">
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => renameCanvas(store, current)}>
          改名
        </button>
        <button
          type="button"
          disabled={canvases.length <= 1}
          title={canvases.length <= 1 ? '最後一個畫布不能刪除' : undefined}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => deleteCanvas(store, current)}
        >
          刪除畫布
        </button>
      </div>
    </div>
  )
}
