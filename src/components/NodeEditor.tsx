import { useLayoutEffect, useRef, useState } from 'react'
import type { ClipboardEvent, KeyboardEvent, MouseEvent } from 'react'
import type { NodeBox } from '../core/layout'
import { plainText, textContent } from '../core/content'
import type { MindNode, Segment } from '../core/model'
import { parseFormulaText } from '../core/plainTextFormula'
import type { EditorStore } from '../store/editorStore'
import { currentFile } from '../store/editorStore'
import { contentFromDom, contentToHtml } from './contentDom'
import { localizePayloadContent, payloadHtml, readPayload, textSegments } from './clipboardContent'
import { registerEditor } from './editorBridge'
import { imageFromClipboard, storeImage } from './imageFile'
import type { LoadImage } from './imageUrl'
import { imageUrl } from './imageUrl'
import { fontSizeOf, lineHeightOf, measureNode, paddingOf } from './nodeAppearance'

/** 相對節點左上角的位置（螢幕像素） */
export interface CaretPoint {
  x: number
  y: number
}

interface Props {
  node: MindNode
  box: NodeBox
  store: EditorStore
  loadImage: LoadImage
  saveImage: SaveImage
  /** 進入編輯時點擊的位置（相對節點左上角）；沒有時全選 */
  caretPoint: CaretPoint | null
}

type SaveImage = (blob: Blob) => Promise<string>

const ENTER_GUARD_MS = 600

function rangeFromPoint(point: CaretPoint): Range | null {
  if (document.caretRangeFromPoint) return document.caretRangeFromPoint(point.x, point.y)
  const position = document.caretPositionFromPoint?.(point.x, point.y)
  if (!position) return null
  const range = document.createRange()
  range.setStart(position.offsetNode, position.offset)
  return range
}

function placeCaret(el: HTMLElement, offset: CaretPoint | null) {
  const selection = window.getSelection()
  if (!selection) return
  const rect = el.getBoundingClientRect()
  const point = offset && { x: rect.left + offset.x, y: rect.top + offset.y }
  let range = point ? rangeFromPoint(point) : null
  if (range && !el.contains(range.startContainer)) range = null
  if (!range) {
    range = document.createRange()
    range.selectNodeContents(el)
    if (point) range.collapse(false)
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

function createActions(
  nodeId: string,
  store: EditorStore,
  load: LoadImage,
  save: SaveImage,
  setDraft: (content: Segment[]) => void,
) {
  let done = false
  let element: HTMLElement | null = null
  /** 最後一次在編輯器內的游標 */
  let saved: Range | null = null
  /** 正在以 $...$ 原始碼修改的公式 */
  let source: HTMLElement | null = null
  const root = () => element!
  const read = () => contentFromDom(root())
  const update = () => setDraft(read())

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

  const insert = (segments: Segment[], range: Range) => {
    range.deleteContents()
    const nodes = nodesFor(segments)
    const fragment = document.createDocumentFragment()
    fragment.append(...nodes)
    range.insertNode(fragment)
    const last = nodes[nodes.length - 1]
    if (last) {
      const after = document.createRange()
      after.setStartAfter(last)
      placeCaretAt(after)
    }
    update()
  }

  /** 原始碼轉回內容：$...$ 成為公式，刪掉 $ 則成為文字 */
  const closeSource = () => {
    const el = source
    source = null
    if (!el?.isConnected) return
    el.replaceWith(...nodesFor(parseFormulaText(el.textContent ?? '')))
    update()
  }

  return {
    attach(el: HTMLElement) {
      element = el
    },
    update,
    commit() {
      if (done) return
      closeSource()
      done = true
      store.updateContent(nodeId, read())
    },
    cancel() {
      done = true
      store.stopEditing()
    },
    onSelectionChange() {
      const selection = window.getSelection()
      if (!selection || selection.rangeCount === 0) return
      const range = selection.getRangeAt(0)
      if (!root().contains(range.startContainer)) return
      saved = range.cloneRange()
      if (source && !source.contains(range.startContainer)) closeSource()
    },
    /** 公式就地展開為 $latex$，游標放在結尾 $ 前 */
    openSource(span: HTMLElement) {
      closeSource()
      const latex = span.dataset.latex ?? ''
      const el = document.createElement('span')
      el.className = 'mind-formula-source'
      el.textContent = `$${latex}$`
      span.replaceWith(el)
      source = el
      const range = document.createRange()
      range.setStart(el.firstChild!, latex.length + 1)
      placeCaretAt(range)
      update()
    },
    /** 複製選取範圍：文字中的公式寫成 $...$，並附本工具格式 */
    copy(data: DataTransfer, cut: boolean) {
      const selection = window.getSelection()
      if (!selection || selection.rangeCount === 0 || selection.isCollapsed) return
      const range = selection.getRangeAt(0)
      if (!root().contains(range.commonAncestorContainer)) return
      const content = contentFromDom(range.cloneContents())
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
      const payload = source?.contains(range.startContainer) ? null : readPayload(data.getData('text/html'))
      if (payload) {
        const fileId = currentFile(store.getState()).id
        void localizePayloadContent(payload, fileId, { load, save }).then(
          (segments) => {
            if (!done) insert(segments, range)
          },
          () => undefined,
        )
        return
      }
      const file = imageFromClipboard(data)
      if (file) {
        void storeImage(save, file).then(
          (image) => {
            if (!done) insert([image], range)
          },
          () => undefined,
        )
        return
      }
      // 修改公式原始碼時只貼純文字
      const segments = source?.contains(range.startContainer)
        ? textContent(data.getData('text/plain'))
        : textSegments(data.getData('text/html'), data.getData('text/plain'))
      if (segments.every((segment) => segment.type === 'text')) {
        document.execCommand('insertText', false, plainText(segments))
        update()
      } else insert(segments, range)
    },
  }
}

export function NodeEditor({ node, box, store, loadImage, saveImage, caretPoint }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const initial = useRef({ content: node.content, caretPoint, loadImage })
  const [draft, setDraft] = useState(node.content)
  const [actions] = useState(() => createActions(node.id, store, loadImage, saveImage, setDraft))
  const mountedAt = useRef(0)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    actions.attach(el)
    mountedAt.current = performance.now()
    const { content, caretPoint: point, loadImage: load } = initial.current
    el.innerHTML = contentToHtml(content)
    hydrateImages(el, load)
    el.focus({ preventScroll: true })
    placeCaret(el, point)
    actions.onSelectionChange()
    document.addEventListener('selectionchange', actions.onSelectionChange)
    const unregister = registerEditor(actions)
    return () => {
      document.removeEventListener('selectionchange', actions.onSelectionChange)
      unregister()
    }
  }, [actions])

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.nativeEvent.isComposing) return
    if (e.key === 'Enter') {
      e.preventDefault()
      if (e.shiftKey) {
        document.execCommand('insertLineBreak')
        actions.update()
      } else actions.commit()
    } else if (e.key === 'Escape') {
      e.preventDefault()
      actions.cancel()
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

  /** 點兩下進入編輯時，第二下落在剛出現的編輯器上，不當成選字或點公式 */
  const isEnteringClick = (e: MouseEvent<HTMLDivElement>) =>
    e.detail > 1 && performance.now() - mountedAt.current < ENTER_GUARD_MS

  const onMouseDown = (e: MouseEvent<HTMLDivElement>) => {
    if (isEnteringClick(e)) e.preventDefault()
  }

  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    if (isEnteringClick(e)) return
    const span = (e.target as Element).closest<HTMLElement>('.mind-formula')
    if (span && e.currentTarget.contains(span)) actions.openSource(span)
  }

  const size = measureNode(node, draft)
  const padding = paddingOf(node)
  const fontSize = fontSizeOf(node)
  const left =
    box.side === 'left'
      ? box.x + box.width - size.width
      : box.side === 'root'
        ? box.x + (box.width - size.width) / 2
        : box.x

  return (
    <div
      ref={ref}
      className="mind-editor"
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
      onClick={onClick}
      onDrop={(e) => e.preventDefault()}
      onBlur={actions.commit}
    />
  )
}
