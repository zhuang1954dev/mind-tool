import { useEffect, useState } from 'react'
import type { EditorStore } from '../store/editorStore'
import { currentFile } from '../store/editorStore'
import type { FileSession } from '../store/fileSession'
import type { FileSummary } from '../storage/storage'
import { useEditorState } from '../store/useEditor'
import { commitEditing } from './commitEditing'
import './FileMenu.css'

const TIME_FORMAT: Intl.DateTimeFormatOptions = {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
}

export function FileMenu({ store, session }: { store: EditorStore; session: FileSession }) {
  const file = currentFile(useEditorState(store))
  const [open, setOpen] = useState(false)
  const [files, setFiles] = useState<FileSummary[]>([])

  const refresh = async () => {
    await session.flush()
    setFiles(await session.list())
  }

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      e.stopImmediatePropagation()
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [open])

  const toggle = () => {
    commitEditing()
    if (open) {
      setOpen(false)
      return
    }
    setOpen(true)
    void refresh()
  }

  const openFile = async (id: string) => {
    await session.open(id)
    setOpen(false)
  }

  const createFile = async () => {
    await session.create()
    setOpen(false)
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
    <div className="toolbar-group file-menu">
      <button
        type="button"
        className="file-menu-button"
        title="檔案列表"
        aria-expanded={open}
        onMouseDown={(e) => e.preventDefault()}
        onClick={toggle}
      >
        檔案<span className="file-menu-title">：{file.title}</span>
      </button>
      {open && (
        <>
          <div className="file-backdrop" onClick={() => setOpen(false)} />
          <div className="file-panel" role="dialog" aria-label="檔案列表">
            <div className="file-panel-header">
              <span className="file-panel-heading">檔案</span>
              <button type="button" onClick={() => void createFile()}>
                新增
              </button>
              <button type="button" className="file-panel-close" onClick={() => setOpen(false)}>
                關閉
              </button>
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
      )}
    </div>
  )
}
