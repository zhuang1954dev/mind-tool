import { useEffect, useState } from 'react'
import type { FileSession } from '../store/fileSession'
import type { FileSummary } from '../storage/storage'
import { TIME_FORMAT } from './fileTime'
import { showToast } from './toast'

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
    <div className="mx-auto flex h-full w-full max-w-120 flex-col text-ink-soft">
      <div className="flex items-center gap-2 border-b border-b-line-soft px-4 py-3">
        <span className="flex-1 text-18 font-semibold">選擇檔案</span>
        <button
          type="button"
          className="min-h-11 rounded-md border px-4 py-0 cursor-pointer border-line bg-white font-inherit font-size-inherit text-inherit"
          disabled={busy}
          onClick={() => void run(session.create)}
        >
          新增
        </button>
      </div>
      {files === null ? (
        <p className="mx-4 my-6 text-center text-subtle">載入中…</p>
      ) : files.length === 0 ? (
        <p className="mx-4 my-6 text-center text-subtle">還沒有檔案，按「新增」建立</p>
      ) : (
        <ul className="m-0 flex-1 list-none overflow-y-auto p-0">
          {files.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className="flex min-h-11 w-full flex-col items-start justify-center rounded-none border-x-0 border-t-0 border-b border-solid border-b-divider px-4 py-2.5 text-left hover:bg-surface cursor-pointer border-line bg-white font-inherit font-size-inherit text-inherit"
                disabled={busy}
                onClick={() => void run(() => session.open(item.id))}
              >
                <span className="max-w-full overflow-hidden text-ellipsis whitespace-nowrap">{item.title}</span>
                <span className="text-12 text-subtle">{new Date(item.updatedAt).toLocaleString('zh-TW', TIME_FORMAT)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
