import { useCallback, useState } from 'react'
import type { Layout } from '../core/model'
import type { EditorStore } from '../store/editorStore'
import type { FileSession } from '../store/fileSession'
import { getAvailableActions } from '../store/availableActions'
import { currentFile } from '../store/editorStore'
import { useEditorState } from '../store/useEditor'
import { commitEditing } from './commitEditing'
import { FilePanel } from './FilePanel'
import { FormulaPanel } from './FormulaPanel'
import { ImagePanel } from './ImagePanel'
import { MoreSheet } from './MoreSheet'
import { StylePanel } from './StylePanel'
import { usePasteImage } from './usePasteImage'
import './Toolbar.css'

const LAYOUT_NAMES: Record<Layout, string> = { mindmap: '心智圖', logic: '邏輯圖' }

type Panel = 'style' | 'formula' | 'image' | 'file' | 'more'

interface ButtonSpec {
  label: string
  title: string
  enabled: boolean
  run: () => void
  pressed?: boolean
  className?: string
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
  const close = useCallback(() => setPanel(null), [])
  const pasteImage = usePasteImage(store, session)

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
        commitEditing()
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
          pressed: panel === 'style',
          run: () => togglePanel('style'),
        },
        {
          label: '公式',
          title: '數學公式（LaTeX）',
          enabled: true,
          pressed: panel === 'formula',
          run: () => togglePanel('formula'),
        },
        {
          label: '圖片',
          title: '節點圖片',
          enabled: true,
          pressed: panel === 'image',
          run: () => togglePanel('image'),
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
          pressed: panel === 'file',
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
          pressed: panel !== null,
          run: () => setPanel(panel === null ? 'more' : null),
        },
      ],
    },
  ]

  const moreItems = [
    { label: '樣式', detail: '選取節點後設定', run: () => setPanel('style') },
    { label: '公式', detail: '選取節點後編輯 LaTeX', run: () => setPanel('formula') },
    { label: '圖片', detail: '選取節點後加入圖片', run: () => setPanel('image') },
    {
      label: '貼上',
      detail: '剪貼簿圖片貼成子節點',
      run: () => {
        close()
        void pasteImage()
      },
    },
    {
      label: '版面',
      detail: `${LAYOUT_NAMES[file.layout]}（點一下切換為${LAYOUT_NAMES[otherLayout]}）`,
      run: () => {
        switchLayout()
        close()
      },
    },
    { label: '檔案', detail: file.title, run: () => setPanel('file') },
  ]

  return (
    <div className="toolbar" role="toolbar">
      {groups.map((group, index) => (
        <div className={`toolbar-group${group.className ? ` ${group.className}` : ''}`} key={index}>
          {group.buttons.map(renderButton)}
        </div>
      ))}
      {panel === 'style' && <StylePanel store={store} onClose={close} onCoverChange={onCoverChange} />}
      {panel === 'formula' && <FormulaPanel store={store} onClose={close} onCoverChange={onCoverChange} />}
      {panel === 'image' && (
        <ImagePanel store={store} session={session} onClose={close} onCoverChange={onCoverChange} />
      )}
      {panel === 'file' && <FilePanel store={store} session={session} onClose={close} />}
      {panel === 'more' && <MoreSheet items={moreItems} onClose={close} />}
    </div>
  )
}
