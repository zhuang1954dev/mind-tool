import { describe, expect, it } from 'vitest'
import { arrangeFiles, type ListedFile } from './fileList'
import type { Folder } from './model'

const folder = (id: string, createdAt: number, pinned = false): Folder => ({
  id,
  name: id,
  createdAt,
  updatedAt: createdAt,
  ...(pinned && { pinned: true }),
})
const file = (id: string, updatedAt: number, extra: Partial<ListedFile> = {}): ListedFile => ({
  id,
  title: id,
  updatedAt,
  ...extra,
})
const ids = (items: { id: string }[]) => items.map((item) => item.id)

describe('檔案列表排列', () => {
  it('資料夾與不放資料夾的檔案分開，各自依更新時間由新到舊', () => {
    const result = arrangeFiles(
      [file('a', 100, { folderId: 'f' }), file('b', 300, { folderId: 'f' }), file('c', 200), file('d', 400)],
      [folder('f', 50)],
    )
    expect(ids(result.folders.map((g) => g.folder))).toEqual(['f'])
    expect(ids(result.folders[0].files)).toEqual(['b', 'a'])
    expect(ids(result.files)).toEqual(['d', 'c'])
  })

  it('資料夾依其中最新檔案排序，空資料夾依建立時間', () => {
    const result = arrangeFiles([file('a', 100, { folderId: 'old' })], [folder('old', 10), folder('empty', 500)])
    expect(ids(result.folders.map((g) => g.folder))).toEqual(['empty', 'old'])
    expect(result.folders[1].updatedAt).toBe(100)
  })

  it('釘選的資料夾與檔案排在同一組最前面', () => {
    const result = arrangeFiles(
      [file('a', 100, { pinned: true }), file('b', 300), file('c', 50, { folderId: 'f2', pinned: true }), file('d', 60, { folderId: 'f2' })],
      [folder('f1', 900), folder('f2', 10, true)],
    )
    expect(ids(result.folders.map((g) => g.folder))).toEqual(['f2', 'f1'])
    expect(ids(result.folders[0].files)).toEqual(['c', 'd'])
    expect(ids(result.files)).toEqual(['a', 'b'])
  })

  it('所屬資料夾已不存在的檔案視為不放資料夾', () => {
    const result = arrangeFiles([file('a', 100, { folderId: 'gone' })], [])
    expect(ids(result.files)).toEqual(['a'])
  })
})
