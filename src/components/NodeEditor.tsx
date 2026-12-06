import { useLayoutEffect, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import type { NodeBox } from '../core/layout'
import type { MindNode } from '../core/model'
import type { EditorStore } from '../store/editorStore'
import { FORMULA_GAP, fontSizeOf, lineHeightOf, measureNode } from './nodeAppearance'

interface Props {
  node: MindNode
  box: NodeBox
  store: EditorStore
}

export function NodeEditor({ node, box, store }: Props) {
  const [draft, setDraft] = useState(node.text)
  const ref = useRef<HTMLTextAreaElement>(null)
  const doneRef = useRef(false)

  useLayoutEffect(() => {
    ref.current?.focus({ preventScroll: true })
    ref.current?.select()
  }, [])

  const commit = () => {
    if (doneRef.current) return
    doneRef.current = true
    store.updateText(node.id, draft)
  }

  const cancel = () => {
    doneRef.current = true
    store.stopEditing()
  }

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing) return
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      commit()
    } else if (e.key === 'Escape') {
      e.preventDefault()
      cancel()
    }
  }

  const size = measureNode({ ...node, formula: undefined, image: undefined }, draft)
  const left =
    box.side === 'left'
      ? box.x + box.width - size.width
      : box.side === 'root'
        ? box.x + (box.width - size.width) / 2
        : box.x
  const fontSize = fontSizeOf(node)

  return (
    <textarea
      ref={ref}
      className="mind-editor"
      value={draft}
      spellCheck={false}
      style={{
        left,
        top: node.image
          ? box.y + node.image.height + FORMULA_GAP
          : node.formula
            ? box.y
            : box.y + (box.height - size.height) / 2,
        width: size.width,
        height: size.height,
        fontSize,
        lineHeight: `${lineHeightOf(fontSize)}px`,
      }}
      onChange={(e) => setDraft(e.target.value)}
      onKeyDown={onKeyDown}
      onBlur={commit}
    />
  )
}
