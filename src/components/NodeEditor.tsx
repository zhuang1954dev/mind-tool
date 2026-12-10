import { useLayoutEffect, useRef, useState } from 'react'
import type { ClipboardEvent, KeyboardEvent, MouseEvent } from 'react'
import type { NodeBox } from '../core/layout'
import type { IndentDirection } from '../core/lineIndent'
import { plainText } from '../core/content'
import type { MindNode, Segment } from '../core/model'
import { comboFromEvent, matchAction } from '../core/shortcuts'
import { editableOffset, formulaToText, textToFormula } from '../core/plainTextFormula'
import type { EditorStore } from '../store/editorStore'
import { currentCanvas, currentFile } from '../store/editorStore'
import type { ContentPos } from './contentDom'
import { ZERO_WIDTH_SPACE, contentFromDom, contentToHtml, rangeAtUnits } from './contentDom'
import { localizePayloadContent, payloadHtml, readPayload, textSegments } from './clipboardContent'
import { registerEditor } from './editorBridge'
import { OBJECT_CHAR, indentEditor, unitText, unitsAt } from './editorIndent'
import { clearFormulaHighlight, highlightFormulas } from './formulaHighlight'
import { imageFromClipboard, storeImage } from './imageFile'
import type { LoadImage } from './imageUrl'
import { imageUrl } from './imageUrl'
import { LinkDialog } from './LinkDialog'
import { useShortcutStore } from './shortcutKeys'
import { findLinkAt, formatLink, unescapeLinkLabel } from '../core/linkSyntax'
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

type SaveImage = (blob: Blob) => Promise<string>

/** 連結視窗的內容；start／end 為要取代的範圍（編輯器單位） */
interface LinkTarget {
  label: string
  url: string
  editing: boolean
  start: number
  end: number
  /** 移除連結時保留的名稱原文 */
  rawLabel: string
}

/** 編輯器中錢號以 \$ 表示，視窗中顯示為 $ */
const fromEditorText = (text: string) => text.replaceAll('\\$', '$')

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

function hydrateImage(span: HTMLElement, load: LoadImage) {
  void imageUrl(load, span.dataset.assetId!).then((url) => {
    if (!url) return
    const img = document.createElement('img')
    img.src = url
    img.alt = ''
    img.draggable = false
    span.replaceChildren(img)
  })
}

function hydrateImages(el: HTMLElement, load: LoadImage) {
  el.querySelectorAll<HTMLElement>('[data-asset-id]').forEach((span) => hydrateImage(span, load))
}

function atomOf(segment: Segment): Node {
  const template = document.createElement('template')
  template.innerHTML = contentToHtml([segment])
  return template.content.firstChild!
}

/** 圖片前後沒有文字時補零寬字元，游標落在文字上，高度維持一行 */
function padImages(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>('[data-asset-id]').forEach((span) => {
    const prev = span.previousSibling
    if (!(prev instanceof Text && prev.data)) span.before(ZERO_WIDTH_SPACE)
    const next = span.nextSibling
    if (!(next instanceof Text && next.data)) span.after(ZERO_WIDTH_SPACE)
  })
}

/** 游標緊鄰圖片旁的零寬字元時先越過它，方向鍵與 Backspace／Delete 才會直接作用在圖片上 */
function skipPadding(key: string) {
  const backward = key === 'Backspace' || key === 'ArrowLeft'
  const forward = key === 'Delete' || key === 'ArrowRight'
  if (!backward && !forward) return
  const selection = window.getSelection()
  if (!selection || !selection.isCollapsed || !(selection.anchorNode instanceof Text)) return
  const text = selection.anchorNode
  const offset = selection.anchorOffset
  if (backward && text.data[offset - 1] === ZERO_WIDTH_SPACE) selection.collapse(text, offset - 1)
  if (forward && text.data[offset] === ZERO_WIDTH_SPACE) selection.collapse(text, offset + 1)
}

/** 編輯器中公式以 $latex$ 文字修改，只有圖片是整塊 */
function createActions(
  nodeId: string,
  store: EditorStore,
  load: LoadImage,
  save: SaveImage,
  setDraft: (content: Segment[]) => void,
  setLink: (target: LinkTarget | null) => void,
) {
  let done = false
  /** 連結視窗開著時，編輯器失去焦點不結束編輯 */
  let linkOpen = false
  let element: HTMLElement | null = null
  /** 最後一次在編輯器內的游標 */
  let saved: Range | null = null
  const root = () => element!
  const read = () => contentFromDom(root(), { editor: true })
  const update = () => {
    setDraft(read())
    highlightFormulas(root())
  }

  const nodesFor = (segments: Segment[]): Node[] =>
    segments.map((segment) => {
      if (segment.type === 'text') return document.createTextNode(segment.text)
      const atom = atomOf(segment)
      if (atom instanceof HTMLElement && segment.type === 'image') hydrateImage(atom, load)
      return atom
    })

  const placeCaretAt = (range: Range) => {
    saved = range
    if (document.activeElement !== root()) return
    const selection = window.getSelection()
    selection?.removeAllRanges()
    selection?.addRange(range)
  }

  const currentRange = (): Range => {
    const selection = window.getSelection()
    if (selection && selection.rangeCount > 0 && root().contains(selection.getRangeAt(0).startContainer)) {
      return selection.getRangeAt(0).cloneRange()
    }
    if (saved && root().contains(saved.startContainer)) return saved.cloneRange()
    const range = document.createRange()
    range.selectNodeContents(root())
    range.collapse(false)
    return range
  }

  /** 插入內容（公式轉為 $...$ 文字），游標移到插入內容之後 */
  const insert = (content: Segment[], range: Range) => {
    const segments = formulaToText(content, true)
    if (segments.every((segment) => segment.type === 'text')) {
      placeCaretAt(range)
      document.execCommand('insertText', false, plainText(segments))
      update()
      return
    }
    range.deleteContents()
    const nodes = nodesFor(segments)
    const fragment = document.createDocumentFragment()
    fragment.append(...nodes)
    range.insertNode(fragment)
    const last = nodes[nodes.length - 1]
    padImages(root())
    // 游標放在文字節點內，高度才會是一行
    const after = document.createRange()
    const next = last.nextSibling
    if (last instanceof Text) after.setStart(last, last.data.length)
    else if (next instanceof Text) after.setStart(next, next.data.startsWith(ZERO_WIDTH_SPACE) ? 1 : 0)
    else after.setStartAfter(last)
    placeCaretAt(after)
    update()
  }

  return {
    attach(el: HTMLElement) {
      element = el
    },
    update,
    commit() {
      if (done || linkOpen) return
      done = true
      store.updateContent(nodeId, textToFormula(read()))
    },
    indent(direction: IndentDirection) {
      if (done) return
      placeCaretAt(indentEditor(root(), currentRange(), direction))
      update()
    },
    openLink() {
      if (done || linkOpen) return
      const range = currentRange()
      const text = unitText(root())
      let start = unitsAt(root(), range.startContainer, range.startOffset)
      const end = unitsAt(root(), range.endContainer, range.endOffset)
      const found = findLinkAt(text, start, end)
      linkOpen = true
      if (found) {
        setLink({
          label: unescapeLinkLabel(fromEditorText(found.label)),
          url: fromEditorText(found.url),
          editing: true,
          start: found.start,
          end: found.end,
          rawLabel: found.label,
        })
        return
      }
      const selected = text.slice(start, end)
      if (selected.includes(OBJECT_CHAR)) start = end
      setLink({
        label: start === end ? '' : unescapeLinkLabel(fromEditorText(selected)),
        url: '',
        editing: false,
        start,
        end,
        rawLabel: '',
      })
    },
    /** 關閉連結視窗：text 為取代 [start, end] 的內容（raw 時不跳脫錢號）；沒有時只回到原游標 */
    closeLink(target: LinkTarget, text?: string, raw = false) {
      linkOpen = false
      setLink(null)
      const el = root()
      el.focus({ preventScroll: true })
      if (text === undefined) {
        placeCaretAt(saved ?? currentRange())
        return
      }
      const range = rangeAtUnits(el, target.start)
      const end = rangeAtUnits(el, target.end)
      range.setEnd(end.startContainer, end.startOffset)
      if (raw) {
        placeCaretAt(range)
        document.execCommand('insertText', false, text)
        update()
      } else insert([{ type: 'text', text }], range)
    },
    saveSelection() {
      const selection = window.getSelection()
      if (!selection || selection.rangeCount === 0) return
      const range = selection.getRangeAt(0)
      if (root().contains(range.startContainer)) saved = range.cloneRange()
    },
    /** 複製選取範圍：文字中的公式寫成 $...$，並附本工具格式 */
    copy(data: DataTransfer, cut: boolean) {
      const selection = window.getSelection()
      if (!selection || selection.rangeCount === 0 || selection.isCollapsed) return
      const range = selection.getRangeAt(0)
      if (!root().contains(range.commonAncestorContainer)) return
      const content = textToFormula(contentFromDom(range.cloneContents()))
      const text = plainText(content)
      const fileId = currentFile(store.getState()).id
      data.setData('text/plain', text)
      data.setData('text/html', payloadHtml({ kind: 'content', fileId, content }, text))
      if (cut) {
        range.deleteContents()
        update()
      }
    },
    paste(data: DataTransfer) {
      const range = currentRange()
      const later = (task: Promise<Segment[]>) =>
        void task.then(
          (segments) => {
            if (!done) insert(segments, range)
          },
          () => undefined,
        )
      const payload = readPayload(data.getData('text/html'))
      if (payload) {
        later(localizePayloadContent(payload, currentFile(store.getState()).id, { load, save }))
        return
      }
      const file = imageFromClipboard(data)
      if (file) {
        later(storeImage(save, file).then((image) => [image]))
        return
      }
      insert(textSegments(data.getData('text/html'), data.getData('text/plain')), range)
    },
  }
}

export function NodeEditor({ node, box, store, loadImage, saveImage, caretPos, startEditingAtEnd }: Props) {
  const shortcuts = useShortcutStore()
  const ref = useRef<HTMLDivElement>(null)
  const initial = useRef({ content: node.content, caretPos, loadImage })
  const [draft, setDraft] = useState(() => formulaToText(node.content))
  const [link, setLink] = useState<LinkTarget | null>(null)
  const [actions] = useState(() => createActions(node.id, store, loadImage, saveImage, setDraft, setLink))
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
