import { useLayoutEffect, useRef, useState } from 'react'
import type { ClipboardEvent, KeyboardEvent } from 'react'
import type { NodeBox } from '../core/layout'
import type { MindNode } from '../core/model'
import type { EditorStore } from '../store/editorStore'
import { contentFromDom, contentToHtml } from './contentDom'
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

export function NodeEditor({ node, box, store, loadImage, caretPoint }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const initial = useRef({ content: node.content, caretPoint, loadImage })
  const [draft, setDraft] = useState(node.content)
  const doneRef = useRef(false)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const { content, caretPoint: point, loadImage: load } = initial.current
    el.innerHTML = contentToHtml(content)
    hydrateImages(el, load)
    el.focus({ preventScroll: true })
    placeCaret(el, point)
  }, [])

  const read = () => (ref.current ? contentFromDom(ref.current) : draft)

  const commit = () => {
    if (doneRef.current) return
    doneRef.current = true
    store.updateContent(node.id, read())
  }

  const cancel = () => {
    doneRef.current = true
    store.stopEditing()
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.nativeEvent.isComposing) return
    if (e.key === 'Enter') {
      e.preventDefault()
      if (e.shiftKey) {
        document.execCommand('insertLineBreak')
        setDraft(read())
      } else commit()
    } else if (e.key === 'Escape') {
      e.preventDefault()
      cancel()
    }
  }

  const onPaste = (e: ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault()
    document.execCommand('insertText', false, e.clipboardData.getData('text/plain'))
    setDraft(read())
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
      onInput={() => setDraft(read())}
      onKeyDown={onKeyDown}
      onPaste={onPaste}
      onDrop={(e) => e.preventDefault()}
      onBlur={commit}
    />
  )
}
