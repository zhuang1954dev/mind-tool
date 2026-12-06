import { useLayoutEffect, useRef, useState } from 'react'
import type { ClipboardEvent, FocusEvent, KeyboardEvent, MouseEvent } from 'react'
import type { NodeBox } from '../core/layout'
import type { MindNode, Segment } from '../core/model'
import type { EditorStore } from '../store/editorStore'
import { contentFromDom, contentToHtml } from './contentDom'
import { editFormula, registerEditor } from './editorBridge'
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
  /** 進入編輯時點擊的位置（相對節點左上角）；沒有時全選 */
  caretPoint: CaretPoint | null
}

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

function hydrateImages(el: HTMLElement, load: LoadImage) {
  el.querySelectorAll<HTMLElement>('[data-asset-id]').forEach((span) => {
    void imageUrl(load, span.dataset.assetId!).then((url) => {
      if (!url) return
      const img = document.createElement('img')
      img.src = url
      img.alt = ''
      img.draggable = false
      span.replaceChildren(img)
    })
  })
}

function atomOf(segment: Segment): Node {
  const template = document.createElement('template')
  template.innerHTML = contentToHtml([segment])
  return template.content.firstChild!
}

function createActions(nodeId: string, store: EditorStore, setDraft: (content: Segment[]) => void) {
  let done = false
  let element: HTMLElement | null = null
  /** 最後一次在編輯器內的游標，開面板後插入用 */
  let saved: Range | null = null
  const root = () => element!
  const read = () => contentFromDom(root())
  const update = () => setDraft(read())
  const saveAfter = (node: Node) => {
    saved = document.createRange()
    saved.setStartAfter(node)
  }

  return {
    attach(el: HTMLElement) {
      element = el
    },
    update,
    commit() {
      if (done) return
      done = true
      store.updateContent(nodeId, read())
    },
    cancel() {
      done = true
      store.stopEditing()
    },
    saveSelection() {
      const selection = window.getSelection()
      if (!selection || selection.rangeCount === 0) return
      const range = selection.getRangeAt(0)
      if (root().contains(range.startContainer)) saved = range.cloneRange()
    },
    resume() {
      root().focus({ preventScroll: true })
      const selection = window.getSelection()
      if (!selection || !saved) return
      selection.removeAllRanges()
      selection.addRange(saved)
    },
    insertFormula(latex: string) {
      let range = saved && root().contains(saved.startContainer) ? saved : null
      if (!range) {
        range = document.createRange()
        range.selectNodeContents(root())
        range.collapse(false)
      }
      const atom = atomOf({ type: 'formula', latex })
      range.deleteContents()
      range.insertNode(atom)
      saveAfter(atom)
      update()
    },
    editFormula(span: HTMLElement) {
      saveAfter(span)
      editFormula({
        latex: span.dataset.latex ?? '',
        apply(latex) {
          if (latex) {
            const atom = atomOf({ type: 'formula', latex })
            span.replaceWith(atom)
            saveAfter(atom)
          } else {
            saved = document.createRange()
            saved.setStartBefore(span)
            span.remove()
          }
          update()
        },
      })
    },
  }
}

export function NodeEditor({ node, box, store, loadImage, caretPoint }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const initial = useRef({ content: node.content, caretPoint, loadImage })
  const [draft, setDraft] = useState(node.content)
  const [actions] = useState(() => createActions(node.id, store, setDraft))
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
    actions.saveSelection()
    document.addEventListener('selectionchange', actions.saveSelection)
    const unregister = registerEditor(actions)
    return () => {
      document.removeEventListener('selectionchange', actions.saveSelection)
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
    document.execCommand('insertText', false, e.clipboardData.getData('text/plain'))
    actions.update()
  }

  /** 點兩下進入編輯時，第二下落在剛出現的編輯器上，不讓瀏覽器把它當成選字 */
  const onMouseDown = (e: MouseEvent<HTMLDivElement>) => {
    if (e.detail > 1 && performance.now() - mountedAt.current < ENTER_GUARD_MS) e.preventDefault()
  }

  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    const span = (e.target as Element).closest<HTMLElement>('.mind-formula')
    if (span && e.currentTarget.contains(span)) actions.editFormula(span)
  }

  /** 焦點移到公式面板時繼續編輯 */
  const onBlur = (e: FocusEvent<HTMLDivElement>) => {
    if (e.relatedTarget instanceof Element && e.relatedTarget.closest('[data-keep-editing]')) return
    actions.commit()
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
      onMouseDown={onMouseDown}
      onClick={onClick}
      onDrop={(e) => e.preventDefault()}
      onBlur={onBlur}
    />
  )
}
