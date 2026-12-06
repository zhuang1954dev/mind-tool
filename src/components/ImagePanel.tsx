import { useEffect, useRef, useState } from 'react'
import type { NodeImage } from '../core/model'
import type { EditorStore } from '../store/editorStore'
import { currentFile } from '../store/editorStore'
import type { FileSession } from '../store/fileSession'
import { useEditorState } from '../store/useEditor'
import { DEFAULT_IMAGE_WIDTH, imageFromClipboard, prepareImage } from './imageFile'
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
  const node = state.selectedId ? currentFile(state).nodes[state.selectedId] : undefined
  const nodeId = node?.id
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
    const insert = async (blob: Blob) => {
      setStatus('處理中…')
      try {
        const prepared = await prepareImage(blob)
        const assetId = await session.saveImage(prepared.blob)
        const width = Math.min(prepared.width, DEFAULT_IMAGE_WIDTH)
        const height = Math.round((prepared.height * width) / prepared.width)
        store.setImage(nodeId, { assetId, width, height })
        setStatus(null)
      } catch {
        setStatus('無法讀取這張圖片')
      }
    }
    const onPaste = (e: ClipboardEvent) => {
      const file = imageFromClipboard(e.clipboardData)
      if (!file) return
      e.preventDefault()
      void insert(file)
    }
    const onPick = () => {
      const file = fileInput.current?.files?.[0]
      if (file) void insert(file)
      if (fileInput.current) fileInput.current.value = ''
    }
    const input = fileInput.current
    window.addEventListener('paste', onPaste)
    input?.addEventListener('change', onPick)
    return () => {
      window.removeEventListener('paste', onPaste)
      input?.removeEventListener('change', onPick)
    }
  }, [nodeId, session, store])

  return (
    <div ref={ref} className="toolbar-panel image-panel" role="dialog" aria-label="圖片">
      <div className="panel-header">
        <span className="panel-heading">圖片</span>
        <button type="button" className="panel-close" onClick={onClose}>
          關閉
        </button>
      </div>
      {node ? (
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
          {node.image && (
            <ImageSize key={`${node.id}:${node.image.assetId}`} store={store} nodeId={node.id} image={node.image} />
          )}
        </div>
      ) : (
        <p className="image-status">請先選取節點</p>
      )}
    </div>
  )
}

function ImageSize({ store, nodeId, image }: { store: EditorStore; nodeId: string; image: NodeImage }) {
  const [width, setWidth] = useState(image.width)
  const commit = () => {
    if (width === image.width) return
    store.setImage(nodeId, { ...image, width, height: Math.round((image.height * width) / image.width) })
  }

  return (
    <>
      <label className="image-size">
        <span>寬度 {width}px</span>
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
      <div className="image-actions">
        <button type="button" onClick={() => store.setImage(nodeId, undefined)}>
          移除圖片
        </button>
      </div>
    </>
  )
}
