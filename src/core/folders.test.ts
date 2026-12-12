import { describe, expect, it } from 'vitest'
import {
  createFolder,
  DEFAULT_FOLDER_NAME,
  moveFileToFolder,
  renameFolder,
  setFilePinned,
  setFolderColor,
  setFolderPinned,
} from './folders'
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
