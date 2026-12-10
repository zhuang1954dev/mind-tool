import type { EditorStore } from '../store/editorStore'
import { currentCanvas, currentFile } from '../store/editorStore'
import { useEditorState } from '../store/useEditor'
import { addCanvas, deleteCanvas, renameCanvas, switchCanvas } from './canvasActions'
import { toolbarButtonBase } from './ui'

const tabButton = `${toolbarButtonBase} flex-none px-2.5 py-0.75 text-13 whitespace-nowrap`

/** 桌面的畫布分頁：點選切換、雙擊改名；手機改用「更多」→「畫布」 */
export function CanvasTabs({ store }: { store: EditorStore }) {
  const state = useEditorState(store)
  const { canvases } = currentFile(state)
  const current = currentCanvas(state)

  return (
    <div className="flex items-center gap-2 border-b border-b-line-soft bg-surface px-3 py-1 mobile:hidden" role="tablist" aria-label="畫布">
      <div className="flex min-w-0 flex-1 gap-1 overflow-x-auto">
        {canvases.map((canvas) => (
          <button
            key={canvas.id}
            type="button"
            role="tab"
            aria-selected={canvas.id === current.id}
            className={`${tabButton} aria-selected:border-accent aria-selected:bg-accent-soft aria-selected:font-semibold`}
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
          className={tabButton}
          title="新增畫布"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => addCanvas(store)}
        >
          ＋
        </button>
      </div>
      <div className="flex flex-none gap-1">
        <button
          type="button"
          className={tabButton}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => renameCanvas(store, current)}
        >
          改名
        </button>
        <button
          type="button"
          className={tabButton}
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
