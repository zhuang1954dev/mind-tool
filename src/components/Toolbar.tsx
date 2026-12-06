import type { EditorStore } from '../store/editorStore'
import type { FileSession } from '../store/fileSession'
import { getAvailableActions } from '../store/availableActions'
import { useEditorState } from '../store/useEditor'
import { commitEditing } from './commitEditing'
import { FileMenu } from './FileMenu'
import './Toolbar.css'

interface ButtonSpec {
  label: string
  title: string
  enabled: boolean
  run: () => void
}

export function Toolbar({ store, session }: { store: EditorStore; session: FileSession }) {
  const state = useEditorState(store)
  const available = getAvailableActions(state)
  const toggleLabel = available.collapsed ? '展開' : '收合'

  const toggleCollapse = () => {
    const { selectedId } = store.getState()
    if (selectedId) store.setCollapsed(selectedId, !available.collapsed)
  }

  const groups: ButtonSpec[][] = [
    [
      { label: '子節點', title: '新增子節點（Tab）', enabled: available.addChild, run: store.addChild },
      { label: '同層', title: '新增同層節點（Enter）', enabled: available.addSibling, run: store.addSibling },
      { label: '刪除', title: '刪除（Delete）', enabled: available.delete, run: store.deleteSelected },
    ],
    [
      {
        label: toggleLabel,
        title: `${toggleLabel}（Ctrl/⌘+/）`,
        enabled: available.toggleCollapse,
        run: toggleCollapse,
      },
    ],
    [
      { label: '復原', title: '復原（Ctrl/⌘+Z）', enabled: available.undo, run: store.undo },
      { label: '重做', title: '重做（Ctrl/⌘+Shift+Z）', enabled: available.redo, run: store.redo },
    ],
  ]

  return (
    <div className="toolbar" role="toolbar">
      <FileMenu store={store} session={session} />
      {groups.map((group, index) => (
        <div className="toolbar-group" key={index}>
          {group.map((button) => (
            <button
              key={button.label}
              type="button"
              title={button.title}
              disabled={!button.enabled}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                commitEditing()
                button.run()
              }}
            >
              {button.label}
            </button>
          ))}
        </div>
      ))}
    </div>
  )
}
