import { useLayoutEffect, useRef, useState } from 'react'
import type { ClipboardEvent, KeyboardEvent, MouseEvent } from 'react'
import type { NodeBox } from '../core/layout'
import type { MindNode, Segment } from '../core/model'
import { comboFromEvent, matchAction } from '../core/shortcuts'
import { editableOffset, formulaToText } from '../core/plainTextFormula'
import type { EditorStore } from '../store/editorStore'
import { currentCanvas, currentFile } from '../store/editorStore'
import type { ContentPos } from './contentDom'
import { contentToHtml, rangeAtUnits } from './contentDom'
import type { LinkTarget, SaveImage } from './contentEditor'
import { createActions, hydrateImages, padImages, skipPadding } from './contentEditor'
import { registerEditor } from './editorBridge'
import { clearFormulaHighlight, highlightFormulas } from './formulaHighlight'
import type { LoadImage } from './imageUrl'
import { LinkDialog } from './LinkDialog'
import { useShortcutStore } from './shortcutKeys'
import { formatLink } from '../core/linkSyntax'
import { fontSizeOf, lineHeightOf, measureNode, paddingOf } from './nodeAppearance'

interface Props {
  node: MindNode
  box: NodeBox
  store: EditorStore
  loadImage: LoadImage
  saveImage: SaveImage
  /** 進入編輯時點擊的內容位置；沒有時全選 */
  caretPos: ContentPos | null
  /** 重新進入編輯並把游標放在內容最後 */
  startEditingAtEnd: (id: string) => void
}

const ENTER_GUARD_MS = 600

/** 依內容位置放游標（公式展開後寬度改變，不能用點擊座標）；沒有位置時全選 */
function placeCaret(el: HTMLElement, content: Segment[], pos: ContentPos | null) {
  const selection = window.getSelection()
  if (!selection) return
  let range: Range
  if (pos) range = rangeAtUnits(el, editableOffset(content, pos.segment, pos.offset))
  else {
    range = document.createRange()
    range.selectNodeContents(el)
  }
  selection.removeAllRanges()
  selection.addRange(range)
}

export function NodeEditor({ node, box, store, loadImage, saveImage, caretPos, startEditingAtEnd }: Props) {
  const shortcuts = useShortcutStore()
  const ref = useRef<HTMLDivElement>(null)
  const initial = useRef({ content: node.content, caretPos, loadImage })
  const [draft, setDraft] = useState(() => formulaToText(node.content))
  const [link, setLink] = useState<LinkTarget | null>(null)
  const [actions] = useState(() => createActions((content) => store.updateContent(node.id, content), true, store, loadImage, saveImage, setDraft, setLink))
  const mountedAt = useRef(0)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    actions.attach(el)
    mountedAt.current = performance.now()
    const { content, caretPos: pos, loadImage: load } = initial.current
    el.innerHTML = contentToHtml(formulaToText(content), { filler: true })
    hydrateImages(el, load)
    padImages(el)
    highlightFormulas(el)
    el.focus({ preventScroll: true })
    placeCaret(el, content, pos)
    actions.saveSelection()
    document.addEventListener('selectionchange', actions.saveSelection)
    const unregister = registerEditor(actions)
    return () => {
      document.removeEventListener('selectionchange', actions.saveSelection)
      unregister()
      clearFormulaHighlight()
    }
  }, [actions])

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.nativeEvent.isComposing || link) return
    if (!e.shiftKey) skipPadding(e.key)
    if (e.key === 'Escape') {
      e.preventDefault()
      actions.commit()
      return
    }
    const action = matchAction(shortcuts.getState(), 'editing', comboFromEvent(e.nativeEvent))
    // 沒有指定動作的 Enter、Tab 也不交給瀏覽器（避免插入區塊或移走焦點）
    if (action || e.key === 'Enter' || e.key === 'Tab') e.preventDefault()
    switch (action) {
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
      case 'editAddChild':
        actions.commit()
        store.addChild()
        break
      case 'editAddSibling':
        if (node.parentId === null) break
        actions.commit()
        store.addSibling()
        break
      case 'editMoveUp':
      case 'editMoveDown': {
        const offset = action === 'editMoveUp' ? -1 : 1
        if (node.parentId === null) break
        const siblings = currentCanvas(store.getState()).nodes[node.parentId].children
        const index = siblings.indexOf(node.id) + offset
        if (index < 0 || index >= siblings.length) break
        actions.commit()
        store.moveSelected(offset)
        startEditingAtEnd(node.id)
        break
      }
    }
  }

  const onPaste = (e: ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault()
    actions.paste(e.clipboardData)
  }

  const onCopy = (e: ClipboardEvent<HTMLDivElement>, cut: boolean) => {
    e.preventDefault()
    actions.copy(e.clipboardData, cut)
  }

  /**
   * 手機點兩下進入編輯時，第二下的滑鼠相容事件落在剛出現的編輯器上；
   * 不讓瀏覽器依點擊座標移動游標或選字（公式展開後座標已對不上內容）
   */
  const onMouseDown = (e: MouseEvent<HTMLDivElement>) => {
    if (performance.now() - mountedAt.current < ENTER_GUARD_MS) e.preventDefault()
  }

  const size = measureNode(node, draft, false)
  const padding = paddingOf(node)
  const fontSize = fontSizeOf(node)
  const left =
    box.side === 'left'
      ? box.x + box.width - size.width
      : box.side === 'root'
        ? box.x + (box.width - size.width) / 2
        : box.x

  return (
    <>
    <div
      ref={ref}
      className="mind-editor absolute m-0 box-border cursor-text overflow-hidden rounded-md border border-accent bg-white text-center font-family-inherit whitespace-pre text-ink outline-none select-text"
      contentEditable
      suppressContentEditableWarning
      spellCheck={false}
      style={{
        left,
        top: box.y + (box.height - size.height) / 2,
        width: size.width,
        height: size.height,
        padding: `${padding.y}px ${padding.x}px`,
        fontSize,
        lineHeight: `${lineHeightOf(fontSize)}px`,
      }}
      onInput={actions.update}
      onKeyDown={onKeyDown}
      onPaste={onPaste}
      onCopy={(e) => onCopy(e, false)}
      onCut={(e) => onCopy(e, true)}
      onMouseDown={onMouseDown}
      onDrop={(e) => e.preventDefault()}
      onBlur={actions.commit}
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
