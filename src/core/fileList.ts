import { folderOf } from './folders'
import type { Folder } from './model'

/** 檔案列表需要的檔案資訊 */
export interface ListedFile {
  id: string
  title: string
  updatedAt: number
  folderId?: string
  pinned?: boolean
}

export interface FolderGroup<F extends ListedFile> {
  folder: Folder
  files: F[]
  /** 排序用的更新時間：其中最新檔案的更新時間，空資料夾為建立時間 */
  updatedAt: number
}

export interface ArrangedFiles<F extends ListedFile> {
  folders: FolderGroup<F>[]
  /** 不放資料夾的檔案 */
  files: F[]
}

/** 釘選的在前，其餘依更新時間由新到舊 */
function pinnedFirst<T>(items: T[], pinned: (item: T) => boolean, updatedAt: (item: T) => number): T[] {
  return [...items].sort((a, b) => Number(pinned(b)) - Number(pinned(a)) || updatedAt(b) - updatedAt(a))
}

/** 最上層先列資料夾、再列不放資料夾的檔案；所屬資料夾已不存在的檔案視為不放資料夾 */
export function arrangeFiles<F extends ListedFile>(files: F[], folders: Folder[]): ArrangedFiles<F> {
  const ids = new Set(folders.map((folder) => folder.id))
  const inFolder = new Map<string, F[]>(folders.map((folder) => [folder.id, []]))
  const loose: F[] = []
  for (const file of files) {
    const id = folderOf(file, ids)
    if (id === undefined) loose.push(file)
    else inFolder.get(id)!.push(file)
  }
  const byFile = (file: F) => file.updatedAt
  const isPinned = (item: { pinned?: boolean }) => item.pinned === true
  const groups = folders.map((folder): FolderGroup<F> => {
    const members = inFolder.get(folder.id)!
    return {
      folder,
      files: pinnedFirst(members, isPinned, byFile),
      updatedAt: members.length > 0 ? Math.max(...members.map(byFile)) : folder.createdAt,
    }
  })
  return {
    folders: pinnedFirst(groups, (group) => isPinned(group.folder), (group) => group.updatedAt),
    files: pinnedFirst(loose, isPinned, byFile),
  }
}
