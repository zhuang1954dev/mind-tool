import { createId } from './id'
import { isColor } from './color'
import type { Folder, MindFile } from './model'

export const DEFAULT_FOLDER_NAME = '未命名資料夾'

export function createFolder(now: number, name: string = DEFAULT_FOLDER_NAME): Folder {
  return { id: createId(), name, createdAt: now, updatedAt: now }
}

export function renameFolder(folder: Folder, name: string, now: number): Folder {
  return { ...folder, name, updatedAt: now }
}

/** color 為 undefined 時清除顏色 */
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

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isSafeId = (value: unknown): value is string => typeof value === 'string' && value !== '' && !(value in Object.prototype)

/** 驗證雲端或匯入的資料夾；不正確的顏色、釘選值移除，結構不符時回傳 undefined */
export function readFolder(value: unknown): Folder | undefined {
  if (!isObject(value) || !isSafeId(value.id) || typeof value.name !== 'string') return undefined
  if (typeof value.createdAt !== 'number' || typeof value.updatedAt !== 'number') return undefined
  const folder: Folder = { id: value.id, name: value.name, createdAt: value.createdAt, updatedAt: value.updatedAt }
  if (isColor(value.color)) folder.color = value.color
  if (value.pinned === true) folder.pinned = true
  return folder
}

/** 移除檔案中不正確的所屬資料夾、釘選與整理時間 */
export function sanitizeOrganization(file: MindFile): MindFile {
  const next: MindFile = { ...file }
  if (!isSafeId(next.folderId)) delete next.folderId
  if (next.pinned !== true) delete next.pinned
  if (typeof next.organizedAt !== 'number') delete next.organizedAt
  return next
}

export function sameFolder(a: Folder, b: Folder): boolean {
  return (
    a.id === b.id &&
    a.name === b.name &&
    a.color === b.color &&
    a.pinned === b.pinned &&
    a.createdAt === b.createdAt &&
    a.updatedAt === b.updatedAt
  )
}

/** 兩邊都有的資料夾：只有一邊改過取那邊，都改過取修改時間較晚者（名稱、顏色、釘選一起） */
export function mergeFolder(base: Folder | undefined, local: Folder, remote: Folder): Folder {
  if (base) {
    if (local.updatedAt === base.updatedAt) return remote
    if (remote.updatedAt === base.updatedAt) return local
  }
  return remote.updatedAt > local.updatedAt ? remote : local
}

/** 檔案的所屬資料夾與釘選：只有一邊改過取那邊，都改過取整理時間較晚者 */
export function mergeOrganization(base: MindFile | undefined, local: MindFile, remote: MindFile): MindFile {
  const at = (file: MindFile) => file.organizedAt ?? 0
  let source = remote.organizedAt !== undefined && at(remote) > at(local) ? remote : local
  if (base) {
    if (local.organizedAt === base.organizedAt) source = remote
    else if (remote.organizedAt === base.organizedAt) source = local
  }
  return source
}

/** 檔案實際所在的資料夾：資料夾已不存在時視為不放資料夾 */
export function folderOf(file: { folderId?: string }, folderIds: ReadonlySet<string>): string | undefined {
  return file.folderId !== undefined && folderIds.has(file.folderId) ? file.folderId : undefined
}
