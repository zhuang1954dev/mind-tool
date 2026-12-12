import { createId } from './id'
import type { Folder, MindFile } from './model'

export const DEFAULT_FOLDER_NAME = '未命名資料夾'

export function createFolder(now: number, name: string = DEFAULT_FOLDER_NAME): Folder {
  return { id: createId(), name, createdAt: now, updatedAt: now }
}

export function renameFolder(folder: Folder, name: string, now: number): Folder {
  return { ...folder, name, updatedAt: now }
}

/** color 為 undefined 時清除底色 */
export function setFolderColor(folder: Folder, color: string | undefined, now: number): Folder {
  const next: Folder = { ...folder, updatedAt: now }
  if (color === undefined) delete next.color
  else next.color = color
  return next
}

export function setFolderPinned(folder: Folder, pinned: boolean, now: number): Folder {
  const next: Folder = { ...folder, updatedAt: now }
  if (pinned) next.pinned = true
  else delete next.pinned
  return next
}

/** 移到資料夾；folderId 為 undefined 時改為不放資料夾。不改變檔案的更新時間 */
export function moveFileToFolder(file: MindFile, folderId: string | undefined, now: number): MindFile {
  const next: MindFile = { ...file, organizedAt: now }
  if (folderId === undefined) delete next.folderId
  else next.folderId = folderId
  return next
}

/** 釘選或取消釘選檔案。不改變檔案的更新時間 */
export function setFilePinned(file: MindFile, pinned: boolean, now: number): MindFile {
  const next: MindFile = { ...file, organizedAt: now }
  if (pinned) next.pinned = true
  else delete next.pinned
  return next
}
