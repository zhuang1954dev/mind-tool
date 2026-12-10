import { useCallback, useState } from 'react'
import type { Layout } from '../core/model'
import type { EditorStore } from '../store/editorStore'
import type { FileSession } from '../store/fileSession'
import { getAvailableActions } from '../store/availableActions'
import { currentCanvas, currentFile } from '../store/editorStore'
import { useEditorState } from '../store/useEditor'
import { commitEditing, indentEditing, openLinkEditing } from './editorBridge'
import { CanvasPanel } from './CanvasPanel'
import { FilePanel } from './FilePanel'
import { FormulaPanel } from './FormulaPanel'
import { ImagePanel } from './ImagePanel'
import { MarkdownPanel } from './MarkdownPanel'
import { MoreSheet } from './MoreSheet'
import { cutSelected, pasteAsChildren, selectedClipData } from './nodeClipboard'
import { readClipboard, writeClipboard } from './clipboardContent'
import { StylePanel } from './StylePanel'
import { showToast } from './toast'
import { toolbarButton } from './ui'

const LAYOUT_NAMES: Record<Layout, string> = { mindmap: '心智圖', logic: '邏輯圖' }

type Panel = 'style' | 'file' | 'formula' | 'image' | 'markdown' | 'more' | 'canvas'

interface ButtonSpec {
  label: string
  title: string
  enabled: boolean
  run: () => void
  pressed?: boolean
  className?: string
  /** 編輯中按下時不結束編輯 */
  keepEditing?: boolean
}

interface Props {
  store: EditorStore
  session: FileSession
  onCoverChange: (height: number) => void
  onSignOut: () => void
}

export function Toolbar({ store, session, onCoverChange, onSignOut }: Props) {
  const state = useEditorState(store)
  const available = getAvailableActions(state)
  const toggleLabel = available.collapsed ? '展開' : '收合'
  const file = currentFile(state)
  const canvas = currentCanvas(state)
  const otherLayout: Layout = canvas.layout === 'mindmap' ? 'logic' : 'mindmap'
  const [panel, setPanel] = useState<Panel | null>(null)
  const close = useCallback(() => setPanel(null), [])
  const openMarkdown = useCallback(() => setPanel('markdown'), [])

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
      className={`${toolbarButton} mobile:min-h-10 mobile:flex-1 mobile:px-0.5 mobile:py-0 mobile:text-14 mobile:whitespace-nowrap${button.className ? ` ${button.className}` : ''}`}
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
      className: 'mobile:hidden',
      buttons: [
        { label: '上移', title: '上移（Alt+↑）', enabled: available.moveUp, run: () => store.moveSelected(-1) },
        { label: '下移', title: '下移（Alt+↓）', enabled: available.moveDown, run: () => store.moveSelected(1) },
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
      className: 'mobile:hidden',
      buttons: [
        { label: '全部展開', title: '全部展開（Ctrl/⌘+Alt+/）', enabled: available.expandAll, run: () => store.setAllCollapsed(false) },
        { label: '全部收合', title: '全部收合（Ctrl/⌘+Alt+/）', enabled: available.collapseAll, run: () => store.setAllCollapsed(true) },
      ],
    },
    {
      buttons: [
        { label: '復原', title: '復原（Ctrl/⌘+Z）', enabled: available.undo, run: store.undo },
        { label: '重做', title: '重做（Ctrl/⌘+Shift+Z）', enabled: available.redo, run: store.redo },
      ],
    },
    ...(state.editingId === null
      ? []
      : [
          {
            className: 'mobile:-order-1 mobile:basis-full',
            buttons: [
              {
                label: '增加縮排',
                title: '增加行首縮排（Tab）',
                enabled: true,
                keepEditing: true,
                run: () => indentEditing('indent'),
              },
              {
                label: '減少縮排',
                title: '減少行首縮排（Shift+Tab）',
                enabled: true,
                keepEditing: true,
                run: () => indentEditing('outdent'),
              },
              {
                label: '連結',
                title: '插入或修改連結（Ctrl/⌘+K）',
                enabled: true,
                keepEditing: true,
                run: openLinkEditing,
              },
            ],
          },
        ]),
    {
      className: 'mobile:hidden ml-auto',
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
          title: '加入公式（編輯中請直接貼上）',
          enabled: state.editingId === null,
          pressed: panel === 'formula',
          run: () => togglePanel('formula'),
        },
        {
          label: '圖片',
          title: '加入或調整圖片（編輯中請直接貼上）',
          enabled: state.editingId === null,
          pressed: panel === 'image',
          run: () => togglePanel('image'),
        },
      ],
    },
    {
      className: 'mobile:hidden',
      buttons: [
        {
          label: `版面：${LAYOUT_NAMES[canvas.layout]}`,
          title: `切換為${LAYOUT_NAMES[otherLayout]}`,
          enabled: true,
          run: switchLayout,
        },
      ],
    },
    {
      className: 'mobile:hidden',
      buttons: [
        {
          label: `檔案：${file.title}`,
          title: '檔案列表',
          enabled: true,
          pressed: panel === 'file',
          className: 'max-w-60 overflow-hidden text-ellipsis whitespace-nowrap',
          run: () => togglePanel('file'),
        },
      ],
    },
    {
      className: 'hidden mobile:flex mobile:flex-1',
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

  const imageIo = { load: session.loadImage, save: session.saveImage }
  const copyToClipboard = (data: ReturnType<typeof selectedClipData>) => {
    close()
    if (data) writeClipboard(data).catch(() => showToast('無法寫入剪貼簿'))
  }
  const pasteFromClipboard = () => {
    close()
    readClipboard()
      .then((data) => pasteAsChildren(store, imageIo, data))
      .catch(() => showToast('無法讀取剪貼簿，請允許網站讀取剪貼簿'))
  }
  const hasSelection = state.selectedId !== null
  const moreItems = [
    { label: '複製', detail: '複製選取節點與子節點', disabled: !hasSelection, run: () => copyToClipboard(selectedClipData(store)) },
    {
      label: '剪下',
      detail: '複製後刪除（根節點不能剪下）',
      disabled: !available.delete,
      run: () => copyToClipboard(cutSelected(store)),
    },
    { label: '貼上', detail: '貼上為選取節點的子節點', disabled: !hasSelection, run: pasteFromClipboard },
    { label: '上移', detail: '與同層的前一個節點交換位置', disabled: !available.moveUp, run: () => store.moveSelected(-1) },
    { label: '下移', detail: '與同層的後一個節點交換位置', disabled: !available.moveDown, run: () => store.moveSelected(1) },
    {
      label: '全部展開',
      detail: '展開所有節點',
      disabled: !available.expandAll,
      run: () => {
        store.setAllCollapsed(false)
        close()
      },
    },
    {
      label: '全部收合',
      detail: '只顯示中心主題與第一層',
      disabled: !available.collapseAll,
      run: () => {
        store.setAllCollapsed(true)
        close()
      },
    },
    { label: '樣式', detail: '選取節點後設定', run: () => setPanel('style') },
    { label: '公式', detail: '加在選取節點最後', run: () => setPanel('formula') },
    { label: '圖片', detail: '加入或調整選取節點的圖片', run: () => setPanel('image') },
    {
      label: '版面',
      detail: `${LAYOUT_NAMES[canvas.layout]}（點一下切換為${LAYOUT_NAMES[otherLayout]}）`,
      run: () => {
        switchLayout()
        close()
      },
    },
    { label: '畫布', detail: canvas.title, run: () => setPanel('canvas') },
    { label: '檔案', detail: file.title, run: () => setPanel('file') },
  ]

  const groupClass = (index: number, extra = '') => {
    const indent = extra.includes('mobile:basis-full')
    const divider = index === 0 ? '' : indent ? ' border-l border-l-line-soft pl-2 mobile:border-l-0 mobile:pl-1' : ' border-l border-l-line-soft pl-2 mobile:pl-1'
    const grow = ['mobile:flex-[3]', 'mobile:flex-[1]', 'mobile:flex-[2]'][index] ?? ''
    return `flex gap-1${divider} ${grow} ${extra}`.trim()
  }

  return (
    <div
      className="relative z-10 flex items-center gap-2 border-b border-b-line-soft bg-white px-3 py-1.5 mobile:flex-wrap mobile:gap-1 mobile:border-t mobile:border-b-0 mobile:border-t-line-soft mobile:px-2 mobile:pt-1.5 mobile:pb-[calc(--spacing(1.5)+env(safe-area-inset-bottom))]"
      role="toolbar"
    >
      {groups.map((group, index) => (
        <div className={groupClass(index, group.className)} key={index}>
          {group.buttons.map(renderButton)}
        </div>
      ))}
      {panel === 'style' && <StylePanel store={store} onClose={close} onCoverChange={onCoverChange} />}
      {panel === 'formula' && <FormulaPanel store={store} onClose={close} onCoverChange={onCoverChange} />}
      {panel === 'image' && (
        <ImagePanel store={store} session={session} onClose={close} onCoverChange={onCoverChange} />
      )}
      {panel === 'file' && (
        <FilePanel store={store} session={session} onClose={close} onOpenMarkdown={openMarkdown} onSignOut={onSignOut} />
      )}
      {panel === 'markdown' && <MarkdownPanel store={store} session={session} onClose={close} />}
      {panel === 'more' && <MoreSheet items={moreItems} onClose={close} />}
      {panel === 'canvas' && <CanvasPanel store={store} onClose={close} />}
    </div>
  )
}
