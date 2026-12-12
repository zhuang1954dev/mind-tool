import { describe, expect, it } from 'vitest'
import {
  createFolder,
  DEFAULT_FOLDER_NAME,
  folderOf,
  mergeFolder,
  mergeOrganization,
  readFolder,
  sanitizeOrganization,
  moveFileToFolder,
  renameFolder,
  setFilePinned,
  setFolderColor,
  setFolderPinned,
} from './folders'
import { mergeFile } from './mergeFile'
import type { MindFile } from './model'
import { createFile } from './operations'

describe('資料夾', () => {
  it('新增資料夾預設名稱為「未命名資料夾」', () => {
    const folder = createFolder(100)
    expect(folder).toMatchObject({ name: DEFAULT_FOLDER_NAME, createdAt: 100, updatedAt: 100 })
    expect(folder.color).toBeUndefined()
    expect(folder.pinned).toBeUndefined()
  })

  it('重新命名更新修改時間', () => {
    expect(renameFolder(createFolder(100), '工作', 200)).toMatchObject({ name: '工作', updatedAt: 200 })
  })

  it('設定與清除底色', () => {
    const colored = setFolderColor(createFolder(100), '#ff0000', 200)
    expect(colored).toMatchObject({ color: '#ff0000', updatedAt: 200 })
    const cleared = setFolderColor(colored, undefined, 300)
    expect('color' in cleared).toBe(false)
    expect(cleared.updatedAt).toBe(300)
  })

  it('釘選與取消釘選', () => {
    const pinned = setFolderPinned(createFolder(100), true, 200)
    expect(pinned).toMatchObject({ pinned: true, updatedAt: 200 })
    expect('pinned' in setFolderPinned(pinned, false, 300)).toBe(false)
  })
})

describe('檔案整理', () => {
  it('移到資料夾與移出，不改變更新時間', () => {
    const file = createFile('主題', 100)
    const moved = moveFileToFolder(file, 'f1', 500)
    expect(moved).toMatchObject({ folderId: 'f1', organizedAt: 500, updatedAt: 100 })
    const out = moveFileToFolder(moved, undefined, 600)
    expect('folderId' in out).toBe(false)
    expect(out).toMatchObject({ organizedAt: 600, updatedAt: 100 })
  })

  it('釘選與取消釘選檔案，不改變更新時間', () => {
    const file = createFile('主題', 100)
    const pinned = setFilePinned(file, true, 500)
    expect(pinned).toMatchObject({ pinned: true, organizedAt: 500, updatedAt: 100 })
    const unpinned = setFilePinned(pinned, false, 600)
    expect('pinned' in unpinned).toBe(false)
    expect(unpinned.updatedAt).toBe(100)
  })
})

describe('資料夾合併與驗證', () => {
  const base = createFolder(100, '工作')

  it('只有一邊改過取那邊，都改過取較晚者', () => {
    const local = renameFolder(base, '本機', 300)
    const remote = setFolderColor(base, '#ff0000', 400)
    expect(mergeFolder(base, local, base)).toBe(local)
    expect(mergeFolder(base, base, remote)).toBe(remote)
    expect(mergeFolder(base, local, remote)).toBe(remote)
    expect(mergeFolder(undefined, renameFolder(base, '晚', 500), remote).name).toBe('晚')
  })

  it('驗證資料夾：結構不符回傳 undefined，不正確的底色與釘選移除', () => {
    expect(readFolder({ ...base, name: 1 })).toBeUndefined()
    expect(readFolder({ ...base, id: '__proto__' })).toBeUndefined()
    expect(readFolder({ ...base, color: 'abc', pinned: 'yes' })).toEqual(base)
    expect(readFolder({ ...base, color: '#00ff00', pinned: true })).toEqual({ ...base, color: '#00ff00', pinned: true })
  })

  it('移除檔案中不正確的所屬資料夾、釘選與整理時間', () => {
    const file = { ...createFile('主題', 100), folderId: 3, pinned: 'yes', organizedAt: 'x' } as unknown as MindFile
    const clean = sanitizeOrganization(file)
    expect('folderId' in clean || 'pinned' in clean || 'organizedAt' in clean).toBe(false)
  })

  it('所屬資料夾已不存在時視為不放資料夾', () => {
    expect(folderOf({ folderId: 'a' }, new Set(['a']))).toBe('a')
    expect(folderOf({ folderId: 'gone' }, new Set(['a']))).toBeUndefined()
    expect(folderOf({}, new Set(['a']))).toBeUndefined()
  })
})

describe('檔案的所屬資料夾與釘選合併', () => {
  const base = createFile('主題', 100)

  it('只有一邊改過取那邊', () => {
    const local = moveFileToFolder(base, 'f1', 300)
    expect(mergeOrganization(base, local, base)).toBe(local)
    expect(mergeOrganization(base, base, local)).toBe(local)
  })

  it('都改過取整理時間較晚者，檔案更新時間不變', () => {
    const local = moveFileToFolder(base, 'f1', 300)
    const remote = setFilePinned(base, true, 400)
    const merged = mergeFile(base, local, remote)
    expect(merged).toMatchObject({ pinned: true, organizedAt: 400, updatedAt: 100 })
    expect('folderId' in merged).toBe(false)
  })

  it('一邊改內容、另一邊移到資料夾：兩者都保留', () => {
    const local = { ...base, title: '新標題', updatedAt: 300 }
    const remote = moveFileToFolder(base, 'f1', 200)
    expect(mergeFile(base, local, remote)).toMatchObject({ title: '新標題', folderId: 'f1', updatedAt: 300 })
  })
})
