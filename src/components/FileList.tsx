import { arrangeFiles } from '../core/fileList'
import type { Folder } from '../core/model'
import type { FileSummary } from '../storage/storage'
import { TIME_FORMAT } from './fileTime'
import { Icon } from './Icon'
import { ItemMenu } from './ItemMenu'
import type { MenuItem } from './ItemMenu'
import { rowButton, rowClass } from './ui'

interface Props {
  files: FileSummary[]
  folders: Folder[]
  currentId: string
  expanded: ReadonlySet<string>
  /** 調整顏色時的預覽：資料夾 ID → 圖示顏色（undefined 為預設） */
  preview?: { id: string; color: string | undefined }
  onToggle: (folderId: string) => void
  onOpen: (fileId: string) => void
  fileMenu: (file: FileSummary) => MenuItem[]
  folderMenu: (folder: Folder, fileCount: number) => MenuItem[]
}

const pinMark = (
  <span className="flex-none text-subtle" title="已釘選" aria-label="已釘選">
    <Icon name="pin" size={14} />
  </span>
)

/** 檔案列表：資料夾在前（可展開收合）、不放資料夾的檔案在後；釘選的排在同一組最前面 */
export function FileList({ files, folders, currentId, expanded, preview, onToggle, onOpen, fileMenu, folderMenu }: Props) {
  const arranged = arrangeFiles(files, folders)

  const fileRow = (item: FileSummary, nested: boolean) => (
    <div key={item.id} className={`${rowClass(item.id === currentId)} ${nested ? 'pl-7' : ''}`}>
      <button type="button" className={rowButton} onClick={() => onOpen(item.id)}>
        <span className="flex max-w-full items-center gap-1">
          <span className="truncate">{item.title}</span>
          {item.pinned && pinMark}
        </span>
        <span className="text-12 font-normal text-subtle">{new Date(item.updatedAt).toLocaleString('zh-TW', TIME_FORMAT)}</span>
      </button>
      <ItemMenu label={`「${item.title}」的更多操作`} items={fileMenu(item)} />
    </div>
  )

  return (
    <>
      {arranged.folders.map(({ folder, files: members }) => {
        const open = expanded.has(folder.id)
        const color = preview?.id === folder.id ? preview.color : folder.color
        return (
          <div key={folder.id} role="group" aria-label={folder.name}>
            <div className={rowClass(false)}>
              <button
                type="button"
                className={`${rowButton} flex-row! items-center! justify-start! gap-1.5`}
                aria-expanded={open}
                onClick={() => onToggle(folder.id)}
              >
                <Icon name={open ? 'collapse' : 'expand'} size={14} />
                <span className="flex" style={color ? { color } : undefined}>
                  <Icon name="folder" size={18} />
                </span>
                <span className="truncate">{folder.name}</span>
                {folder.pinned && pinMark}
              </button>
              <ItemMenu label={`「${folder.name}」的更多操作`} items={folderMenu(folder, members.length)} />
            </div>
            {open && members.map((item) => fileRow(item, true))}
          </div>
        )
      })}
      {arranged.files.map((item) => fileRow(item, false))}
    </>
  )
}
