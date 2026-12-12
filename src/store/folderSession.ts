import { createFolder, moveFileToFolder, renameFolder, setFilePinned, setFolderColor, setFolderPinned } from '../core/folders'
import type { Folder } from '../core/model'
import type { FolderStorage } from '../storage/storage'
import type { FileSession } from './fileSession'

/** 資料夾操作：資料夾存取透過 FolderStorage，檔案的所屬資料夾與釘選透過 FileSession */
export interface FolderSession {
  list(): Promise<Folder[]>
  create(): Promise<Folder>
  rename(id: string, name: string): Promise<void>
  /** color 為 undefined 時清除顏色 */
  setColor(id: string, color: string | undefined): Promise<void>
  setPinned(id: string, pinned: boolean): Promise<void>
  /** withFiles：一併刪除其中的檔案；否則其中的檔案改為不放資料夾 */
  remove(id: string, withFiles: boolean): Promise<void>
  setFilePinned(fileId: string, pinned: boolean): Promise<void>
  /** 把檔案移到資料夾；folderId 為 undefined 時改為不放資料夾。已在目標中的檔案不變 */
  moveFiles(fileIds: string[], folderId: string | undefined): Promise<void>
}

export function createFolderSession(
  folders: FolderStorage,
  files: FileSession,
  now: () => number = Date.now,
): FolderSession {
  const update = async (id: string, change: (folder: Folder) => Folder) => {
    const folder = (await folders.listFolders()).find((item) => item.id === id)
    if (folder) await folders.saveFolder(change(folder))
  }

  return {
    list: () => folders.listFolders(),
    async create() {
      const folder = createFolder(now())
      await folders.saveFolder(folder)
      return folder
    },
    rename: (id, name) => update(id, (folder) => renameFolder(folder, name, now())),
    setColor: (id, color) => update(id, (folder) => setFolderColor(folder, color, now())),
    setPinned: (id, pinned) => update(id, (folder) => setFolderPinned(folder, pinned, now())),
    async remove(id, withFiles) {
      await files.flush()
      const members = (await files.list()).filter((file) => file.folderId === id)
      for (const file of members) {
        if (withFiles) await files.remove(file.id)
        else await files.organize(file.id, (f) => moveFileToFolder(f, undefined, now()))
      }
      await folders.deleteFolder(id)
    },
    setFilePinned: (fileId, pinned) => files.organize(fileId, (file) => setFilePinned(file, pinned, now())),
    async moveFiles(fileIds, folderId) {
      for (const id of fileIds) {
        await files.organize(id, (file) => (file.folderId === folderId ? file : moveFileToFolder(file, folderId, now())))
      }
    },
  }
}
