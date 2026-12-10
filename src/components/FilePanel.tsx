import { useEffect, useRef, useState } from 'react'
import type { EditorStore } from '../store/editorStore'
import { currentFile } from '../store/editorStore'
import type { FileSession } from '../store/fileSession'
import type { FileSummary } from '../storage/storage'
import { downloadBlob } from '../export/download'
import { createId } from '../core/id'
import { exportFileName } from '../export/fileName'
import { buildExport, dataUrlToBlob, parseExport, prepareImport } from '../export/jsonFile'
import { useEditorState } from '../store/useEditor'
import { TIME_FORMAT } from './fileTime'
import { showToast } from './toast'
import { listPanel, panelBackdrop, panelButton, panelClose, panelHeader, panelHeading } from './ui'

const fileItem = 'flex cursor-pointer items-center gap-1.5 border-b border-b-divider px-2.5 py-2 mobile:px-3 mobile:py-2.5'

interface Props {
  store: EditorStore
  session: FileSession
  onClose: () => void
  onOpenMarkdown: () => void
  onSignOut: () => void
}

export function FilePanel({ store, session, onClose, onOpenMarkdown, onSignOut }: Props) {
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
      showToast('匯出失敗，請再試一次。')
    } finally {
      setExporting(false)
    }
  }

  const importJson = async (picked: File | undefined) => {
    if (!picked) return
    const data = parseExport(await picked.text())
    if (!data) {
      showToast('無法匯入：檔案格式不正確')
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
      showToast('匯入失敗，請再試一次。')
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
      <div className={panelBackdrop} onClick={onClose} />
      <div className={listPanel} role="dialog" aria-label="檔案列表">
        <div className={`flex ${panelHeader}`}>
          <span className={panelHeading}>檔案</span>
          <button type="button" className={panelClose} onClick={onClose}>
            關閉
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5 border-b border-b-line-soft px-2.5 py-2 mobile:px-3 mobile:py-2.5">
          <button type="button" className={panelButton} onClick={() => void createFile()}>
            新增
          </button>
          <button type="button" className={panelButton} disabled={exporting} onClick={() => void exportJson()}>
            {exporting ? '匯出中…' : '匯出 JSON'}
          </button>
          <button type="button" className={panelButton} onClick={() => importInput.current?.click()}>
            匯入 JSON
          </button>
          <button type="button" className={panelButton} onClick={onOpenMarkdown}>
            Markdown
          </button>
          <button type="button" className={panelButton} onClick={onSignOut}>
            登出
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
        <ul className="m-0 flex-1 list-none overflow-y-auto p-0">
          {files.map((item) => (
            <li
              key={item.id}
              className={item.id === file.id ? `${fileItem} bg-accent-soft` : `${fileItem} hover:bg-surface`}
              onClick={() => void openFile(item.id)}
            >
              <div className="min-w-0 flex-1">
                <div className="overflow-hidden text-ellipsis whitespace-nowrap">{item.title}</div>
                <div className="text-12 text-subtle">
                  {new Date(item.updatedAt).toLocaleString('zh-TW', TIME_FORMAT)}
                </div>
              </div>
              <button
                type="button"
                className={panelButton}
                onClick={(e) => {
                  e.stopPropagation()
                  void rename(item)
                }}
              >
                重新命名
              </button>
              <button
                type="button"
                className={panelButton}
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
