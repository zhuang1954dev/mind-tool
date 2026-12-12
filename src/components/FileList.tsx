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
  /** 選取模式中勾選的檔案；不在選取模式時省略 */
  selected?: ReadonlySet<string>
  onSelect?: (fileId: string) => void
}

const pinMark = (
  <span className="flex-none text-subtle" title="已釘選" aria-label="已釘選">
    <Icon name="pin" size={14} />
  </span>
)

/** 檔案列表：資料夾在前（可展開收合）、不放資料夾的檔案在後；釘選的排在同一組最前面 */
export function FileList(props: Props) {
  const { files, folders, currentId, expanded, preview, onToggle, onOpen, fileMenu, folderMenu, selected, onSelect } = props
  const arranged = arrangeFiles(files, folders)

  const fileRow = (item: FileSummary, nested: boolean) => {
    const checked = selected?.has(item.id) ?? false
    return (
      <div key={item.id} className={`${rowClass(item.id === currentId)} ${nested ? 'pl-7' : ''}`}>
        <button
          type="button"
          className={`${rowButton} ${selected ? 'flex-row! items-center! justify-start! gap-2' : ''}`}
          {...(selected && { role: 'checkbox', 'aria-checked': checked })}
          onClick={() => (selected ? onSelect?.(item.id) : onOpen(item.id))}
        >
          {selected && (
            <span
              className={`flex size-4.5 flex-none items-center justify-center rounded-sm border ${
                checked ? 'border-accent bg-accent text-white' : 'border-line bg-white'
              }`}
            >
              {checked && <Icon name="check" size={14} />}
            </span>
          )}
          <span className="flex min-w-0 max-w-full flex-col items-start">
            <span className="flex max-w-full items-center gap-1">
              <span className="truncate">{item.title}</span>
              {item.pinned && pinMark}
            </span>
            <span className="text-12 font-normal text-subtle">{new Date(item.updatedAt).toLocaleString('zh-TW', TIME_FORMAT)}</span>
          </span>
        </button>
        {!selected && <ItemMenu label={`「${item.title}」的更多操作`} items={fileMenu(item)} />}
      </div>
    )
  }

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
              {!selected && <ItemMenu label={`「${folder.name}」的更多操作`} items={folderMenu(folder, members.length)} />}
            </div>
            {open && members.map((item) => fileRow(item, true))}
          </div>
        )
      })}
      {arranged.files.map((item) => fileRow(item, false))}
    </>
  )
}
