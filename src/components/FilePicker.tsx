import { useEffect, useState } from 'react'
import type { FileSession } from '../store/fileSession'
import type { FileSummary } from '../storage/storage'
import { TIME_FORMAT } from './fileTime'
import { showToast } from './toast'
import './FilePicker.css'

interface Props {
  session: FileSession
  onOpened: () => void
}

/** 進入工作區時選擇要開啟的檔案 */
export function FilePicker({ session, onOpened }: Props) {
  const [files, setFiles] = useState<FileSummary[] | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    void session.list().then((list) => active && setFiles(list))
    return () => {
      active = false
    }
  }, [session])

  const run = async (action: () => Promise<void>) => {
    if (busy) return
    setBusy(true)
    try {
      await action()
      onOpened()
    } catch {
      setBusy(false)
      showToast('開啟失敗，請再試一次。')
    }
  }

  return (
    <div className="file-picker">
      <div className="file-picker-header">
        <span className="file-picker-heading">選擇檔案</span>
        <button type="button" disabled={busy} onClick={() => void run(session.create)}>
          新增
        </button>
      </div>
      {files === null ? (
        <p className="file-picker-empty">載入中…</p>
      ) : files.length === 0 ? (
        <p className="file-picker-empty">還沒有檔案，按「新增」建立</p>
      ) : (
        <ul className="file-picker-list">
          {files.map((item) => (
            <li key={item.id}>
              <button type="button" disabled={busy} onClick={() => void run(() => session.open(item.id))}>
                <span className="file-picker-title">{item.title}</span>
                <span className="file-picker-time">{new Date(item.updatedAt).toLocaleString('zh-TW', TIME_FORMAT)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
