import { useCallback, useState } from 'react'
import type { Layout } from '../core/model'
import type { EditorStore } from '../store/editorStore'
import type { FileSession } from '../store/fileSession'
import { getAvailableActions } from '../store/availableActions'
import { currentCanvas, currentFile } from '../store/editorStore'
import { useEditorState } from '../store/useEditor'
import { commitEditing, indentEditing, openLinkEditing } from './editorBridge'
import { FormulaPanel } from './FormulaPanel'
import { Icon, type IconName } from './Icon'
import { ImagePanel } from './ImagePanel'
import { MoreSheet, type MoreGroup } from './MoreSheet'
import { cutSelected, pasteAsChildren, selectedClipData } from './nodeClipboard'
import { readClipboard, writeClipboard } from './clipboardContent'
import { StylePanel } from './StylePanel'
import { showToast } from './toast'

const LAYOUT_NAMES: Record<Layout, string> = { mindmap: '心智圖', logic: '邏輯圖' }
const LAYOUTS: Layout[] = ['mindmap', 'logic']

type Panel = 'style' | 'formula' | 'image' | 'more'

interface ActionSpec {
  icon: IconName
  label: string
  title: string
  enabled: boolean
  run: () => void
  pressed?: boolean
  /** 編輯中按下時不結束編輯 */
  keepEditing?: boolean
}

/** 桌面頂端列的圖示按鈕 */
const iconButton =
  'flex size-9 cursor-pointer items-center justify-center rounded-lg border-none bg-transparent p-0 text-icon hover:enabled:not-aria-pressed:bg-hover disabled:cursor-default disabled:text-faint aria-pressed:bg-accent-soft aria-pressed:text-accent-strong'

/** 手機操作列的圖示＋文字按鈕 */
const barButton =
  'flex h-14 min-w-0 flex-1 cursor-pointer flex-col items-center justify-center gap-0.75 rounded-xl border-none bg-transparent p-0 font-family-inherit text-11 text-icon disabled:cursor-default disabled:text-faint aria-pressed:bg-accent-soft aria-pressed:text-accent-strong'

/** 手機頂端列的圖示按鈕 */
const headerButton =
  'flex size-11 flex-none cursor-pointer items-center justify-center rounded-xl border-none bg-transparent p-0 text-icon disabled:cursor-default disabled:text-faint'

function press(action: ActionSpec) {
  if (!action.keepEditing) commitEditing()
  action.run()
}

function ActionButton({ action, className, withLabel, size }: { action: ActionSpec; className: string; withLabel?: boolean; size?: number }) {
  return (
    <button
      type="button"
      title={action.title}
      aria-label={withLabel ? undefined : action.label}
      className={className}
      disabled={!action.enabled}
      aria-pressed={action.pressed}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => press(action)}
    >
      <Icon name={action.icon} size={size} />
      {withLabel && action.label}
    </button>
  )
}

function historyActions(store: EditorStore, available: ReturnType<typeof getAvailableActions>): ActionSpec[] {
  return [
    { icon: 'undo', label: '復原', title: '復原（Ctrl/⌘+Z）', enabled: available.undo, run: store.undo },
    { icon: 'redo', label: '重做', title: '重做（Ctrl/⌘+Shift+Z）', enabled: available.redo, run: store.redo },
  ]
}

/** 手機頂端列右側的復原、重做 */
export function MobileHistory({ store }: { store: EditorStore }) {
  const available = getAvailableActions(useEditorState(store))
  return (
    <>
      {historyActions(store, available).map((action) => (
        <ActionButton key={action.label} action={action} className={headerButton} size={22} />
      ))}
    </>
  )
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
  const canvas = currentCanvas(state)
  const otherLayout: Layout = canvas.layout === 'mindmap' ? 'logic' : 'mindmap'
  const editing = state.editingId !== null
  const [panel, setPanel] = useState<Panel | null>(null)
  const close = useCallback(() => setPanel(null), [])

  const toggleCollapse = () => {
    const { selectedId } = store.getState()
    if (selectedId) store.setCollapsed(selectedId, !available.collapsed)
  }

  const togglePanel = (next: Panel) => setPanel((current) => (current === next ? null : next))

  const nodeActions: ActionSpec[] = [
    { icon: 'child', label: '子節點', title: '新增子節點（Tab）', enabled: available.addChild, run: store.addChild },
    { icon: 'sibling', label: '同層', title: '新增同層節點（Enter）', enabled: available.addSibling, run: store.addSibling },
    { icon: 'delete', label: '刪除', title: '刪除（Delete）', enabled: available.delete, run: store.deleteSelected },
  ]
  const collapseAction: ActionSpec = {
    icon: available.collapsed ? 'expand' : 'collapse',
    label: toggleLabel,
    title: `${toggleLabel}（Ctrl/⌘+/）`,
    enabled: available.toggleCollapse,
    run: toggleCollapse,
  }
  const editingActions: ActionSpec[] = [
    { icon: 'indent', label: '增加縮排', title: '增加行首縮排（Tab）', enabled: true, keepEditing: true, run: () => indentEditing('indent') },
    { icon: 'outdent', label: '減少縮排', title: '減少行首縮排（Shift+Tab）', enabled: true, keepEditing: true, run: () => indentEditing('outdent') },
    { icon: 'link', label: '連結', title: '插入或修改連結（Ctrl/⌘+K）', enabled: true, keepEditing: true, run: openLinkEditing },
  ]
  const panelActions: ActionSpec[] = [
    { icon: 'style', label: '樣式', title: '節點樣式', enabled: true, pressed: panel === 'style', run: () => togglePanel('style') },
    {
      icon: 'formula',
      label: '公式',
      title: '加入公式（編輯中請直接貼上）',
      enabled: !editing,
      pressed: panel === 'formula',
      run: () => togglePanel('formula'),
    },
    {
      icon: 'image',
      label: '圖片',
      title: '加入或調整圖片（編輯中請直接貼上）',
      enabled: !editing,
      pressed: panel === 'image',
      run: () => togglePanel('image'),
    },
  ]

  const desktopGroups: { name: string; actions: ActionSpec[] }[] = [
    { name: '節點', actions: nodeActions },
    {
      name: '收合',
      actions: [
        collapseAction,
        { icon: 'expandAll', label: '全部展開', title: '全部展開（Ctrl/⌘+Alt+/）', enabled: available.expandAll, run: () => store.setAllCollapsed(false) },
        { icon: 'collapseAll', label: '全部收合', title: '全部收合（Ctrl/⌘+Alt+/）', enabled: available.collapseAll, run: () => store.setAllCollapsed(true) },
      ],
    },
    { name: '歷史', actions: historyActions(store, available) },
    ...(editing ? [{ name: '編輯', actions: editingActions }] : []),
  ]

  const mobileActions: ActionSpec[] = [
    ...nodeActions,
    collapseAction,
    panelActions[0],
    {
      icon: 'more',
      label: '更多',
      title: '更多功能',
      enabled: true,
      pressed: panel !== null && panel !== 'style',
      run: () => setPanel(panel === null || panel === 'style' ? 'more' : null),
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
  const thenClose = (run: () => void) => () => {
    run()
    close()
  }
  const moreGroups: MoreGroup[] = [
    {
      name: '剪貼簿',
      items: [
        { icon: 'copy', label: '複製', disabled: !hasSelection, run: () => copyToClipboard(selectedClipData(store)) },
        { icon: 'cut', label: '剪下', disabled: !available.delete, run: () => copyToClipboard(cutSelected(store)) },
        { icon: 'paste', label: '貼上', disabled: !hasSelection, run: pasteFromClipboard },
      ],
    },
    {
      name: '移動節點',
      items: [
        { icon: 'moveUp', label: '上移', disabled: !available.moveUp, run: () => store.moveSelected(-1) },
        { icon: 'moveDown', label: '下移', disabled: !available.moveDown, run: () => store.moveSelected(1) },
      ],
    },
    {
      name: '收合',
      items: [
        { icon: 'expandAll', label: '全部展開', disabled: !available.expandAll, run: thenClose(() => store.setAllCollapsed(false)) },
        { icon: 'collapseAll', label: '全部收合', disabled: !available.collapseAll, run: thenClose(() => store.setAllCollapsed(true)) },
      ],
    },
    {
      name: '插入內容',
      items: [
        { icon: 'formula', label: '公式', disabled: editing, run: () => setPanel('formula') },
        { icon: 'image', label: '圖片', disabled: editing, run: () => setPanel('image') },
      ],
    },
    {
      name: '畫布',
      items: [
        {
          icon: 'layout',
          label: `版面：${LAYOUT_NAMES[canvas.layout]}`,
          title: `切換為${LAYOUT_NAMES[otherLayout]}`,
          run: thenClose(() => store.setLayout(otherLayout)),
        },
      ],
    },
  ]

  const chooseLayout = (layout: Layout) => {
    commitEditing()
    if (layout !== canvas.layout) store.setLayout(layout)
  }

  return (
    <div
      className="relative z-10 flex-none border-b border-b-line-soft bg-surface mobile:border-t mobile:border-b-0 mobile:border-t-line-soft mobile:bg-white"
      role="toolbar"
    >
      <div className="flex h-13 items-center gap-1.5 pr-3 pl-4 mobile:hidden">
        <div className="mr-3 min-w-0 truncate text-14 text-subtle">
          {currentFile(state).title} <span className="text-faint">/</span> <span className="text-ink">{canvas.title}</span>
        </div>
        {desktopGroups.map((group) => (
          <div key={group.name} role="group" aria-label={group.name} className="flex flex-none gap-0.5 border-l border-l-line-soft px-1.5">
            {group.actions.map((action) => (
              <ActionButton key={action.label} action={action} className={iconButton} />
            ))}
          </div>
        ))}
        <div className="ml-auto flex flex-none items-center gap-2.5">
          <div role="group" aria-label="版面" className="flex rounded-lg bg-segment p-0.75">
            {LAYOUTS.map((layout) => (
              <button
                key={layout}
                type="button"
                title={`切換為${LAYOUT_NAMES[layout]}`}
                aria-pressed={canvas.layout === layout}
                className="h-7.5 cursor-pointer rounded-md border-none bg-transparent px-3 font-family-inherit text-13 text-muted aria-pressed:bg-white aria-pressed:text-ink aria-pressed:shadow-segment"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => chooseLayout(layout)}
              >
                {LAYOUT_NAMES[layout]}
              </button>
            ))}
          </div>
          <div role="group" aria-label="面板" className="flex gap-0.5 border-l border-l-line-soft pl-2.5">
            {panelActions.map((action) => (
              <ActionButton key={action.label} action={action} className={iconButton} />
            ))}
          </div>
        </div>
      </div>
      <div className="hidden mobile:block">
        {editing && (
          <div role="group" aria-label="編輯" className="flex gap-0.5 border-b border-b-line-soft px-1.5 pt-1">
            {editingActions.map((action) => (
              <ActionButton key={action.label} action={action} className={barButton} withLabel size={22} />
            ))}
          </div>
        )}
        <div className="flex gap-0.5 px-1.5 pt-1.5 pb-[calc(--spacing(1.5)+env(safe-area-inset-bottom))]">
          {mobileActions.map((action) => (
            <ActionButton key={action.label} action={action} className={barButton} withLabel size={22} />
          ))}
        </div>
      </div>
      {panel === 'style' && <StylePanel store={store} onClose={close} onCoverChange={onCoverChange} />}
      {panel === 'formula' && <FormulaPanel store={store} onClose={close} onCoverChange={onCoverChange} />}
      {panel === 'image' && (
        <ImagePanel store={store} session={session} onClose={close} onCoverChange={onCoverChange} />
      )}
      {panel === 'more' && <MoreSheet groups={moreGroups} onClose={close} />}
    </div>
  )
}
