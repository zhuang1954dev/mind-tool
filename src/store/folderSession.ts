import { createFolder, moveFileToFolder, renameFolder, setFilePinned, setFolderColor, setFolderPinned } from '../core/folders'
import type { Folder, MindFile } from '../core/model'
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
  /** 建立新資料夾並匯入其中的檔案（不開啟）；pinned 為檔案在原資料夾中的釘選。回傳新資料夾 */
  importFolder(
    name: string,
    color: string | undefined,
    files: { file: MindFile; pinned: boolean; assets: { id: string; blob: Blob }[] }[],
  ): Promise<Folder>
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
    async importFolder(name, color, imported) {
      const time = now()
      const folder = setFolderColor(createFolder(time, name), color, time)
      await folders.saveFolder(folder)
      for (const { file, pinned, assets } of imported) {
        await files.importFile(setFilePinned(moveFileToFolder(file, folder.id, time), pinned, time), assets, { open: false })
      }
      return folder
    },
    async moveFiles(fileIds, folderId) {
      for (const id of fileIds) {
        await files.organize(id, (file) => (file.folderId === folderId ? file : moveFileToFolder(file, folderId, now())))
      }
    },
  }
}
