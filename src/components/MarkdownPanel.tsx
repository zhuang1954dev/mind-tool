import { useEffect, useState } from 'react'
import type { EditorStore } from '../store/editorStore'
import { currentCanvas, currentFile } from '../store/editorStore'
import type { FileSession } from '../store/fileSession'
import { downloadBlob } from '../export/download'
import { exportFileName } from '../export/fileName'
import type { DocImage } from '../export/markdownDoc'
import { imageAssetIds } from '../export/jsonFile'
import { parseMarkdownDoc, toMarkdownDoc } from '../export/markdownDoc'
import { createZip } from '../export/zip'
import './MarkdownPanel.css'

interface Props {
  store: EditorStore
  session: FileSession
  onClose: () => void
}

const EXTENSIONS: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
}

/** 檢視、複製、編輯後套用目前檔案的完整 Markdown，或匯出為 zip（md＋images/） */
export function MarkdownPanel({ store, session, onClose }: Props) {
  const [text, setText] = useState<string | null>(null)
  const [images, setImages] = useState<DocImage[]>([])
  const [status, setStatus] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    const file = currentFile(store.getState())
    const canvas = currentCanvas(store.getState())
    void Promise.all(
      imageAssetIds(file).map(async (id) => [id, (await session.loadImage(id))?.type ?? ''] as const),
    ).then((types) => {
      if (!active) return
      const typeOf = new Map(types)
      const doc = toMarkdownDoc(canvas, (id) => EXTENSIONS[typeOf.get(id) ?? ''] ?? 'png')
      setText(doc.text)
      setImages(doc.images)
    })
    return () => {
      active = false
    }
  }, [store, session])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopImmediatePropagation()
      onClose()
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [onClose])

  const copy = async () => {
    if (text === null) return
    try {
      await navigator.clipboard.writeText(text)
      setStatus('已複製')
    } catch {
      setStatus('無法複製，請手動選取文字')
    }
  }

  const apply = () => {
    if (text === null) return
    const tree = parseMarkdownDoc(text, images)
    if (!tree) {
      setStatus('內容是空的，無法套用')
      return
    }
    store.replaceTree(tree)
    onClose()
  }

  const exportZip = async () => {
    if (text === null) return
    setStatus('匯出中…')
    try {
      const title = currentFile(store.getState()).title
      const encoder = new TextEncoder()
      const entries = [{ name: exportFileName(title, 'md'), data: encoder.encode(text) }]
      for (const image of images) {
        const blob = await session.loadImage(image.assetId)
        if (blob) entries.push({ name: image.path, data: new Uint8Array(await blob.arrayBuffer()) })
      }
      const zip = createZip(entries)
      downloadBlob(exportFileName(title, 'zip'), new Blob([zip], { type: 'application/zip' }))
      setStatus(null)
    } catch {
      setStatus('匯出失敗，請再試一次')
    }
  }

  return (
    <>
      <div className="panel-backdrop" onClick={onClose} />
      <div className="markdown-panel" role="dialog" aria-label="Markdown">
        <div className="panel-header">
          <span className="panel-heading">Markdown</span>
          <button type="button" className="markdown-close" onClick={onClose}>
            關閉
          </button>
        </div>
        <textarea
          className="markdown-text"
          value={text ?? '載入中…'}
          disabled={text === null}
          spellCheck={false}
          onChange={(e) => {
            setText(e.target.value)
            setStatus(null)
          }}
        />
        <div className="markdown-actions">
          {status && <span className="markdown-status">{status}</span>}
          <button type="button" disabled={text === null} onClick={() => void copy()}>
            複製
          </button>
          <button type="button" disabled={text === null} onClick={() => void exportZip()}>
            匯出 zip
          </button>
          <button type="button" className="markdown-apply" disabled={text === null} onClick={apply}>
            套用
          </button>
        </div>
      </div>
    </>
  )
}
