import { useEffect, useRef, useState } from 'react'
import type { ImageSegment, MindNode } from '../core/model'
import type { EditorStore } from '../store/editorStore'
import { currentCanvas } from '../store/editorStore'
import type { FileSession } from '../store/fileSession'
import { useEditorState } from '../store/useEditor'
import { imageFromClipboard, storeImage } from './imageFile'
import { useCoverHeight } from './useCoverHeight'
import './ImagePanel.css'

const MIN_WIDTH = 40
const MAX_WIDTH = 600

interface Props {
  store: EditorStore
  session: FileSession
  onClose: () => void
  onCoverChange: (height: number) => void
}

export function ImagePanel({ store, session, onClose, onCoverChange }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const state = useEditorState(store)
  const node = state.selectedId ? currentCanvas(state).nodes[state.selectedId] : undefined
  const nodeId = state.editingId === null ? node?.id : undefined
  const [status, setStatus] = useState<string | null>(null)
  useCoverHeight(ref, onCoverChange)

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && store.getState().editingId === null) onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [store, onClose])

  useEffect(() => {
    if (!nodeId) return
    const append = async (blob: Blob) => {
      setStatus('處理中…')
      try {
        const image = await storeImage(session.saveImage, blob)
        const target = currentCanvas(store.getState()).nodes[nodeId]
        if (target) store.updateContent(nodeId, [...target.content, image])
        setStatus(null)
      } catch {
        setStatus('無法讀取這張圖片')
      }
    }
    const onPaste = (e: ClipboardEvent) => {
      const file = imageFromClipboard(e.clipboardData)
      if (!file) return
      e.preventDefault()
      e.stopImmediatePropagation()
      void append(file)
    }
    const onPick = () => {
      const file = fileInput.current?.files?.[0]
      if (file) void append(file)
      if (fileInput.current) fileInput.current.value = ''
    }
    const input = fileInput.current
    window.addEventListener('paste', onPaste, true)
    input?.addEventListener('change', onPick)
    return () => {
      window.removeEventListener('paste', onPaste, true)
      input?.removeEventListener('change', onPick)
    }
  }, [nodeId, session, store])

  const hint = state.editingId !== null ? '編輯中請直接貼上圖片' : !node ? '請先選取節點' : null

  return (
    <div ref={ref} className="toolbar-panel image-panel" role="dialog" aria-label="圖片">
      <div className="panel-header">
        <span className="panel-heading">圖片</span>
        <button type="button" className="panel-close" onClick={onClose}>
          關閉
        </button>
      </div>
      {hint || !node ? (
        <p className="image-status">{hint}</p>
      ) : (
        <div className="image-body">
          <input ref={fileInput} type="file" accept="image/*" hidden />
          <div className="image-actions">
            <button type="button" onClick={() => fileInput.current?.click()}>
              選擇圖片
            </button>
            <div
              className="image-paste-zone"
              contentEditable
              suppressContentEditableWarning
              inputMode="none"
              onBeforeInput={(e) => e.preventDefault()}
            >
              <span className="paste-hint-desktop">按 Ctrl/⌘+V 貼上圖片</span>
              <span className="paste-hint-mobile">長按此處貼上圖片</span>
            </div>
          </div>
          {status && <p className="image-status">{status}</p>}
          {node.content.map((segment, index) =>
            segment.type === 'image' ? (
              <ImageRow
                key={`${index}:${segment.assetId}:${segment.width}`}
                store={store}
                node={node}
                index={index}
                image={segment}
                number={node.content.slice(0, index + 1).filter((s) => s.type === 'image').length}
              />
            ) : null,
          )}
        </div>
      )}
    </div>
  )
}

interface RowProps {
  store: EditorStore
  node: MindNode
  index: number
  image: ImageSegment
  number: number
}

function ImageRow({ store, node, index, image, number }: RowProps) {
  const [width, setWidth] = useState(image.width)
  const replace = (next: ImageSegment | null) => {
    const content = [...node.content]
    if (next) content[index] = next
    else content.splice(index, 1)
    store.updateContent(node.id, content)
  }
  const commit = () => {
    if (width === image.width) return
    replace({ ...image, width, height: Math.round((image.height * width) / image.width) })
  }

  return (
    <div className="image-row">
      <label className="image-size">
        <span>
          圖片 {number}：寬度 {width}px
        </span>
        <input
          type="range"
          min={MIN_WIDTH}
          max={MAX_WIDTH}
          value={width}
          onChange={(e) => setWidth(Number(e.target.value))}
          onPointerUp={commit}
          onKeyUp={commit}
          onBlur={commit}
        />
      </label>
      <button type="button" onClick={() => replace(null)}>
        刪除
      </button>
    </div>
  )
}
