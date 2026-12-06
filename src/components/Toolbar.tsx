import { useCallback, useEffect, useState } from 'react'
import type { Layout } from '../core/model'
import type { EditorStore } from '../store/editorStore'
import type { FileSession } from '../store/fileSession'
import { getAvailableActions } from '../store/availableActions'
import { currentFile } from '../store/editorStore'
import { useEditorState } from '../store/useEditor'
import type { FormulaEdit } from './editorBridge'
import { activeEditor, commitEditing, onEditFormula } from './editorBridge'
import { FilePanel } from './FilePanel'
import { FormulaPanel } from './FormulaPanel'
import { MoreSheet } from './MoreSheet'
import { StylePanel } from './StylePanel'
import './Toolbar.css'

const LAYOUT_NAMES: Record<Layout, string> = { mindmap: '心智圖', logic: '邏輯圖' }

type Panel = 'style' | 'file' | 'formula' | 'more'

interface ButtonSpec {
  label: string
  title: string
  enabled: boolean
  run: () => void
  pressed?: boolean
  className?: string
  /** 按下時不結束編輯 */
  keepEditing?: boolean
}

interface Props {
  store: EditorStore
  session: FileSession
  onCoverChange: (height: number) => void
}

export function Toolbar({ store, session, onCoverChange }: Props) {
  const state = useEditorState(store)
  const available = getAvailableActions(state)
  const toggleLabel = available.collapsed ? '展開' : '收合'
  const file = currentFile(state)
  const otherLayout: Layout = file.layout === 'mindmap' ? 'logic' : 'mindmap'
  const [panel, setPanel] = useState<Panel | null>(null)
  /** owner：開啟時編輯中的節點；編輯結束或換節點後面板不再顯示 */
  const [formula, setFormula] = useState<{ key: number; owner: string | null; edit: FormulaEdit | null }>({
    key: 0,
    owner: null,
    edit: null,
  })
  const close = useCallback(() => setPanel(null), [])
  const closeFormula = useCallback(() => {
    setPanel(null)
    activeEditor()?.resume()
  }, [])
  const activePanel =
    panel === 'formula' && formula.owner !== null && formula.owner !== state.editingId ? null : panel

  const openFormula = useCallback(
    (edit: FormulaEdit | null) => {
      setFormula((current) => ({ key: current.key + 1, owner: store.getState().editingId, edit }))
      setPanel('formula')
    },
    [store],
  )

  useEffect(() => onEditFormula(openFormula), [openFormula])

  const toggleCollapse = () => {
    const { selectedId } = store.getState()
    if (selectedId) store.setCollapsed(selectedId, !available.collapsed)
  }

  const togglePanel = (next: Panel) => setPanel((current) => (current === next ? null : next))
  const switchLayout = () => store.setLayout(otherLayout)

  const renderButton = (button: ButtonSpec) => (
    <button
      key={button.label}
      type="button"
      title={button.title}
      className={button.className}
      disabled={!button.enabled}
      aria-pressed={button.pressed}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => {
        if (!button.keepEditing) commitEditing()
        button.run()
      }}
    >
      {button.label}
    </button>
  )

  const groups: { className?: string; buttons: ButtonSpec[] }[] = [
    {
      buttons: [
        { label: '子節點', title: '新增子節點（Tab）', enabled: available.addChild, run: store.addChild },
        { label: '同層', title: '新增同層節點（Enter）', enabled: available.addSibling, run: store.addSibling },
        { label: '刪除', title: '刪除（Delete）', enabled: available.delete, run: store.deleteSelected },
      ],
    },
    {
      buttons: [
        {
          label: toggleLabel,
          title: `${toggleLabel}（Ctrl/⌘+/）`,
          enabled: available.toggleCollapse,
          run: toggleCollapse,
        },
      ],
    },
    {
      buttons: [
        { label: '復原', title: '復原（Ctrl/⌘+Z）', enabled: available.undo, run: store.undo },
        { label: '重做', title: '重做（Ctrl/⌘+Shift+Z）', enabled: available.redo, run: store.redo },
      ],
    },
    {
      className: 'toolbar-desktop toolbar-right',
      buttons: [
        {
          label: '樣式',
          title: '節點樣式',
          enabled: true,
          pressed: activePanel === 'style',
          run: () => togglePanel('style'),
        },
        {
          label: '公式',
          title: '插入公式',
          enabled: state.selectedId !== null || state.editingId !== null,
          pressed: activePanel === 'formula',
          keepEditing: true,
          run: () => (activePanel === 'formula' ? closeFormula() : openFormula(null)),
        },
      ],
    },
    {
      className: 'toolbar-desktop',
      buttons: [
        {
          label: `版面：${LAYOUT_NAMES[file.layout]}`,
          title: `切換為${LAYOUT_NAMES[otherLayout]}`,
          enabled: true,
          run: switchLayout,
        },
      ],
    },
    {
      className: 'toolbar-desktop',
      buttons: [
        {
          label: `檔案：${file.title}`,
          title: '檔案列表',
          enabled: true,
          pressed: activePanel === 'file',
          className: 'file-menu-button',
          run: () => togglePanel('file'),
        },
      ],
    },
    {
      className: 'toolbar-mobile',
      buttons: [
        {
          label: '更多',
          title: '更多功能',
          enabled: true,
          pressed: activePanel !== null,
          keepEditing: true,
          run: () => {
            if (activePanel === null) setPanel('more')
            else if (activePanel === 'formula') closeFormula()
            else close()
          },
        },
      ],
    },
  ]

  const moreItems = [
    {
      label: '樣式',
      detail: '選取節點後設定',
      run: () => {
        commitEditing()
        setPanel('style')
      },
    },
    { label: '公式', detail: '編輯中插入在游標位置', run: () => openFormula(null) },
    {
      label: '版面',
      detail: `${LAYOUT_NAMES[file.layout]}（點一下切換為${LAYOUT_NAMES[otherLayout]}）`,
      run: () => {
        commitEditing()
        switchLayout()
        close()
      },
    },
    {
      label: '檔案',
      detail: file.title,
      run: () => {
        commitEditing()
        setPanel('file')
      },
    },
  ]

  return (
    <div className="toolbar" role="toolbar">
      {groups.map((group, index) => (
        <div className={`toolbar-group${group.className ? ` ${group.className}` : ''}`} key={index}>
          {group.buttons.map(renderButton)}
        </div>
      ))}
      {activePanel === 'style' && <StylePanel store={store} onClose={close} onCoverChange={onCoverChange} />}
      {activePanel === 'formula' && (
        <FormulaPanel
          key={formula.key}
          store={store}
          edit={formula.edit}
          onClose={closeFormula}
          onCoverChange={onCoverChange}
        />
      )}
      {activePanel === 'file' && <FilePanel store={store} session={session} onClose={close} />}
      {activePanel === 'more' && <MoreSheet items={moreItems} onClose={close} />}
    </div>
  )
}
