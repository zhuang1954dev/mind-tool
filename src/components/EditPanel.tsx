import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { contentEquals, normalizeContent, plainText } from '../core/content'
import { formatLink } from '../core/linkSyntax'
import type { Segment } from '../core/model'
import { formulaToText, textToFormula } from '../core/plainTextFormula'
import { comboFromEvent, matchAction } from '../core/shortcuts'
import type { EditPanelMode } from '../storage/editPanelMode'
import { createEditPanelModeStorage } from '../storage/editPanelMode'
import type { EditorStore } from '../store/editorStore'
import { currentCanvas, currentFile } from '../store/editorStore'
import { useEditorState } from '../store/useEditor'
import type { FileSession } from '../store/fileSession'
import { contentToHtml } from './contentDom'
import { Icon } from './Icon'
import type { LinkTarget } from './contentEditor'
import { createActions, hydrateImages, padImages, skipPadding } from './contentEditor'
import {
  commitEditing,
  currentDraft,
  focusEditor,
  inputEditor,
  isInEditPanel,
  publishDraft,
  runEditingAction,
  subscribeDraft,
} from './editorBridge'
import { clearFormulaHighlight, highlightFormulas } from './formulaHighlight'
import { EditToolbar } from './EditToolbar'
import { LinkDialog } from './LinkDialog'
import { NodeContent } from './NodeContent'
import { useShortcutStore } from './shortcutKeys'
import { SidePanel } from './SidePanel'
import { NodeStyleFields, styleOptionClass } from './StylePanel'

interface Props {
  store: EditorStore
  session: FileSession
  /** 編輯中的節點內容（開啟時沒有編輯中的內容才使用） */
  content: Segment[]
}

const MODE_NAMES: Record<EditPanelMode, string> = { source: '原始碼', render: '渲染結果', both: '原始碼與渲染結果' }
const MODE_ICONS = { source: 'source', render: 'preview', both: 'split' } as const
const MODES = Object.keys(MODE_NAMES) as EditPanelMode[]
const modeStorage = createEditPanelModeStorage()

/** 節點編輯面板（桌面）：編輯節點時開啟，和節點即時同步；結束編輯時關閉 */
export function EditPanel({ store, session, content: initial }: Props) {
  const ref = useRef<HTMLElement>(null)
  const [mode, setModeState] = useState(() => modeStorage.get())
  const [content, setContent] = useState(() => currentDraft() ?? initial)
  const [styleOpen, setStyleOpen] = useState(false)
  const state = useEditorState(store)
  const node = state.editingId ? currentCanvas(state).nodes[state.editingId] : undefined

  useEffect(() => subscribeDraft((next) => setContent(next)), [])

  const setMode = (next: EditPanelMode) => {
    // 原始碼區要隱藏時，焦點先回到節點，不結束編輯
    if (next === 'render' && ref.current?.contains(document.activeElement)) {
      document.querySelector<HTMLElement>('.mind-editor')?.focus({ preventScroll: true })
    }
    modeStorage.set(next)
    setModeState(next)
  }

  const modes = (
    <div role="group" aria-label="顯示模式" className="mr-1 flex rounded-lg bg-segment p-0.75">
      {MODES.map((item) => (
        <button
          key={item}
          type="button"
          aria-pressed={mode === item}
          aria-label={MODE_NAMES[item]}
          title={MODE_NAMES[item]}
          className="flex size-7 cursor-pointer items-center justify-center rounded-md border-none bg-transparent p-0 text-subtle aria-pressed:bg-white aria-pressed:text-ink aria-pressed:shadow-segment"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setMode(item)}
        >
          <Icon name={MODE_ICONS[item]} size={16} />
        </button>
      ))}
    </div>
  )

  return (
    <SidePanel ref={ref} title="編輯" onClose={commitEditing} headerExtra={modes} panel="edit" keepFocus desktopOnly>
      <div className="flex h-full flex-col">
        <p className="m-0 flex-none truncate px-4 pt-2 pb-1 text-12 text-subtle">節點：{plainText(content) || '（空白）'}</p>
        <EditToolbar
          target={inputEditor}
          saveImage={session.saveImage}
          style={{ open: styleOpen, onToggle: () => setStyleOpen((open) => !open) }}
        />
        <div className="flex min-h-0 flex-1">
          {mode !== 'render' && (
            <div className="min-h-0 min-w-0 flex-1 overflow-y-auto">
              <SourceEditor store={store} session={session} initial={content} />
            </div>
          )}
          {mode !== 'source' && (
            <div
              aria-label="渲染結果"
              className={`box-border min-h-0 min-w-0 flex-1 overflow-y-auto bg-surface px-4 py-3 text-left text-14 leading-6 whitespace-pre-wrap text-ink [overflow-wrap:anywhere] ${
                mode === 'both' ? 'border-l border-l-divider' : ''
              }`}
            >
              {content.length > 0 ? <NodeContent content={content} loadImage={session.loadImage} /> : <span className="text-faint">（空白）</span>}
            </div>
          )}
        </div>
        {styleOpen && (
          <div aria-label="節點樣式" className="max-h-[45%] flex-none overflow-y-auto border-t border-t-divider">
            <NodeStyleFields store={store} node={node} optionClass={styleOptionClass} keepEditing />
          </div>
        )}
      </div>
    </SidePanel>
  )
}

interface SourceProps {
  store: EditorStore
  session: FileSession
  initial: Segment[]
}

/** 原始語法編輯區：輸入即同步到節點；焦點移到節點不算結束編輯，移到其他地方則結束 */
function SourceEditor({ store, session, initial }: SourceProps) {
  const shortcuts = useShortcutStore()
  const ref = useRef<HTMLDivElement>(null)
  const start = useRef(initial)
  const [link, setLink] = useState<LinkTarget | null>(null)
  const [self] = useState(() => ({}))
  const [actions] = useState(() =>
    createActions(
      () => commitEditing(),
      false,
      store,
      session.loadImage,
      session.saveImage,
      (next) => publishDraft(textToFormula(next), self),
      setLink,
    ),
  )

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    actions.attach(el)
    el.innerHTML = contentToHtml(formulaToText(start.current), { filler: true })
    hydrateImages(el, session.loadImage)
    padImages(el)
    highlightFormulas(el)
    document.addEventListener('selectionchange', actions.saveSelection)
    let release: (() => void) | undefined
    const onFocus = () => {
      release?.()
      release = focusEditor(actions)
    }
    el.addEventListener('focus', onFocus)
    return () => {
      document.removeEventListener('selectionchange', actions.saveSelection)
      el.removeEventListener('focus', onFocus)
      release?.()
      clearFormulaHighlight(el)
    }
  }, [actions, session])

  /** 在節點輸入時，這裡跟著更新 */
  useEffect(
    () =>
      subscribeDraft((content, source) => {
        if (source !== self && !contentEquals(normalizeContent(content), normalizeContent(actions.content()))) actions.reset(content)
      }),
    [actions, self],
  )

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.nativeEvent.isComposing || link) return
    if (!e.shiftKey) skipPadding(e.key)
    if (e.key === 'Escape') {
      // 只結束編輯，不讓其他面板也收到 Esc
      e.preventDefault()
      e.stopPropagation()
      actions.commit()
      return
    }
    const action = matchAction(shortcuts.getState(), 'editing', comboFromEvent(e.nativeEvent))
    if (action || e.key === 'Enter' || e.key === 'Tab') e.preventDefault()
    switch (action) {
      case undefined:
        break
      case 'finishEditing':
        actions.commit()
        break
      case 'newLine':
        document.execCommand('insertLineBreak')
        actions.update()
        break
      case 'indent':
      case 'outdent':
        actions.indent(action)
        break
      case 'insertLink':
        actions.openLink()
        break
      default:
        runEditingAction(action)
    }
  }

  return (
    <>
      <div
        ref={ref}
        role="textbox"
        aria-multiline="true"
        aria-label="節點內容（原始碼）"
        className="box-border min-h-full w-full cursor-text px-4 py-3 text-left text-14 leading-6 whitespace-pre-wrap text-ink outline-none select-text [overflow-wrap:anywhere]"
        contentEditable
        suppressContentEditableWarning
        spellCheck={false}
        onInput={actions.update}
        onKeyDown={onKeyDown}
        onPaste={(e) => {
          e.preventDefault()
          actions.paste(e.clipboardData)
        }}
        onCopy={(e) => {
          e.preventDefault()
          actions.copy(e.clipboardData, false)
        }}
        onCut={(e) => {
          e.preventDefault()
          actions.copy(e.clipboardData, true)
        }}
        onDrop={(e) => e.preventDefault()}
        onBlur={(e) => {
          // 焦點移到節點或面板內不算結束編輯；連結視窗開著、切換到其他視窗（例如選擇圖片檔案）時也不算
          if (link || isInEditPanel(e.relatedTarget) || !document.hasFocus()) return
          if (e.relatedTarget instanceof Element && e.relatedTarget.closest('.mind-editor')) return
          actions.commit()
        }}
      />
      {link && (
        <LinkDialog
          label={link.label}
          url={link.url}
          editing={link.editing}
          canvases={currentFile(store.getState()).canvases}
          currentCanvasId={currentCanvas(store.getState()).id}
          onSubmit={(label, url) => actions.closeLink(link, formatLink(label, url))}
          onRemove={() => actions.closeLink(link, link.rawLabel, true)}
          onCancel={() => actions.closeLink(link)}
        />
      )}
    </>
  )
}
