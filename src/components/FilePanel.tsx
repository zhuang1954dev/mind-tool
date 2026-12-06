import { useEffect, useRef, useState } from 'react'
import type { EditorStore } from '../store/editorStore'
import { currentFile } from '../store/editorStore'
import type { FileSession } from '../store/fileSession'
import type { FileSummary } from '../storage/storage'
import { downloadBlob } from '../export/download'
import { createId } from '../core/id'
import { exportFileName } from '../export/fileName'
import { buildExport, dataUrlToBlob, parseExport, prepareImport } from '../export/jsonFile'
import { toMarkdown } from '../export/markdown'
import { useEditorState } from '../store/useEditor'
import './FilePanel.css'

const TIME_FORMAT: Intl.DateTimeFormatOptions = {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
}

interface Props {
  store: EditorStore
  session: FileSession
  onClose: () => void
}

export function FilePanel({ store, session, onClose }: Props) {
  const file = currentFile(useEditorState(store))
  const [files, setFiles] = useState<FileSummary[]>([])
  const [exporting, setExporting] = useState(false)
  const importInput = useRef<HTMLInputElement>(null)

  const refresh = async () => {
    await session.flush()
    setFiles(await session.list())
  }

  useEffect(() => {
    let active = true
    void session
      .flush()
      .then(() => session.list())
      .then((list) => active && setFiles(list))
    return () => {
      active = false
    }
  }, [session])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      e.stopImmediatePropagation()
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [onClose])

  const openFile = async (id: string) => {
    await session.open(id)
    onClose()
  }

  const createFile = async () => {
    await session.create()
    onClose()
  }

  const exportJson = async () => {
    setExporting(true)
    try {
      const current = currentFile(store.getState())
      const data = await buildExport(current, session.loadImage)
      downloadBlob(exportFileName(current.title, 'json'), new Blob([JSON.stringify(data)], { type: 'application/json' }))
    } catch {
      window.alert('匯出失敗，請再試一次。')
    } finally {
      setExporting(false)
    }
  }

  const exportMarkdown = () => {
    const current = currentFile(store.getState())
    downloadBlob(exportFileName(current.title, 'md'), new Blob([toMarkdown(current)], { type: 'text/markdown' }))
  }

  const importJson = async (picked: File | undefined) => {
    if (!picked) return
    const data = parseExport(await picked.text())
    if (!data) {
      window.alert('無法匯入：檔案格式不正確')
      return
    }
    try {
      const { file: imported, assets } = prepareImport(data, createId)
      await session.importFile(
        imported,
        assets.map(({ id, dataUrl }) => ({ id, blob: dataUrlToBlob(dataUrl) })),
      )
      onClose()
    } catch {
      window.alert('匯入失敗，請再試一次。')
    }
  }

  const rename = async (item: FileSummary) => {
    const title = window.prompt('檔案名稱', item.title)?.trim()
    if (!title) return
    await session.rename(item.id, title)
    await refresh()
  }

  const remove = async (item: FileSummary) => {
    if (!window.confirm(`刪除「${item.title}」？刪除後無法復原。`)) return
    await session.remove(item.id)
    await refresh()
  }

  return (
    <>
      <div className="panel-backdrop" onClick={onClose} />
      <div className="file-panel" role="dialog" aria-label="檔案列表">
        <div className="panel-header">
          <span className="panel-heading">檔案</span>
          <button type="button" className="panel-close" onClick={onClose}>
            關閉
          </button>
        </div>
        <div className="file-actions">
          <button type="button" onClick={() => void createFile()}>
            新增
          </button>
          <button type="button" disabled={exporting} onClick={() => void exportJson()}>
            {exporting ? '匯出中…' : '匯出 JSON'}
          </button>
          <button type="button" onClick={() => importInput.current?.click()}>
            匯入 JSON
          </button>
          <button type="button" onClick={exportMarkdown}>
            匯出 Markdown
          </button>
          <input
            ref={importInput}
            type="file"
            accept=".json,application/json"
            hidden
            onChange={(e) => {
              void importJson(e.target.files?.[0])
              e.target.value = ''
            }}
          />
        </div>
        <ul className="file-list">
          {files.map((item) => (
            <li
              key={item.id}
              className={item.id === file.id ? 'file-item is-current' : 'file-item'}
              onClick={() => void openFile(item.id)}
            >
              <div className="file-item-info">
                <div className="file-item-title">{item.title}</div>
                <div className="file-item-time">
                  {new Date(item.updatedAt).toLocaleString('zh-TW', TIME_FORMAT)}
                </div>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  void rename(item)
                }}
              >
                重新命名
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  void remove(item)
                }}
              >
                刪除
              </button>
            </li>
          ))}
        </ul>
      </div>
    </>
  )
}
