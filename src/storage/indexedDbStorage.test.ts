import { IDBFactory } from 'fake-indexeddb'
import { describe, expect, it } from 'vitest'
import { addChild, createFile, updateContent } from '../core/operations'
import { createIndexedDbStorage } from './indexedDbStorage'

function setup() {
  const factory = new IDBFactory()
  return { factory, storage: createIndexedDbStorage(factory, 'test') }
}

function sampleFile(title: string, now: number) {
  const file = createFile(title, now)
  const { file: withChild, nodeId } = addChild(file, file.rootId, now)
  return updateContent(
    withChild,
    nodeId!,
    [
      { type: 'text', text: '子節點' },
      { type: 'formula', latex: 'x^2' },
      { type: 'image', assetId: 'img1', width: 100, height: 50 },
    ],
    now,
  )
}

describe('IndexedDB storage', () => {
  it('儲存後讀回完整檔案', async () => {
    const { storage } = setup()
    const file = sampleFile('主題', 100)
    await storage.saveFile(file)
    expect(await storage.getFile(file.id)).toEqual(file)
  })

  it('讀取不存在的檔案回傳 undefined', async () => {
    const { storage } = setup()
    expect(await storage.getFile('missing')).toBeUndefined()
  })

  it('同一個 ID 再儲存會覆蓋', async () => {
    const { storage } = setup()
    const file = sampleFile('主題', 100)
    await storage.saveFile(file)
    const renamed = { ...file, title: '新標題', updatedAt: 200 }
    await storage.saveFile(renamed)
    expect(await storage.getFile(file.id)).toEqual(renamed)
    expect(await storage.listFiles()).toHaveLength(1)
  })

  it('列出檔案摘要，依更新時間由新到舊', async () => {
    const { storage } = setup()
    const older = sampleFile('舊', 100)
    const newer = sampleFile('新', 300)
    const middle = sampleFile('中', 200)
    for (const f of [older, newer, middle]) await storage.saveFile(f)
    expect(await storage.listFiles()).toEqual([
      { id: newer.id, title: '新', updatedAt: 300 },
      { id: middle.id, title: '中', updatedAt: 200 },
      { id: older.id, title: '舊', updatedAt: 100 },
    ])
  })

  it('圖片以 Blob 儲存並讀回', async () => {
    const { storage } = setup()
    const blob = new Blob(['image-bytes'], { type: 'image/png' })
    await storage.saveAsset({ id: 'img1', fileId: 'f1', blob, updatedAt: 100 })
    const asset = await storage.getAsset('img1')
    expect(asset).toMatchObject({ id: 'img1', fileId: 'f1', updatedAt: 100 })
    expect(asset!.blob.type).toBe('image/png')
    expect(await asset!.blob.text()).toBe('image-bytes')
  })

  it('刪除檔案時一併刪除它的圖片，其他檔案的圖片保留', async () => {
    const { storage } = setup()
    const a = sampleFile('A', 100)
    const b = sampleFile('B', 100)
    await storage.saveFile(a)
    await storage.saveFile(b)
    const blob = new Blob(['x'])
    await storage.saveAsset({ id: 'a1', fileId: a.id, blob, updatedAt: 1 })
    await storage.saveAsset({ id: 'a2', fileId: a.id, blob, updatedAt: 1 })
    await storage.saveAsset({ id: 'b1', fileId: b.id, blob, updatedAt: 1 })
    await storage.deleteFile(a.id)
    expect(await storage.getFile(a.id)).toBeUndefined()
    expect(await storage.getAsset('a1')).toBeUndefined()
    expect(await storage.getAsset('a2')).toBeUndefined()
    expect(await storage.getAsset('b1')).toBeDefined()
    expect(await storage.getFile(b.id)).toBeDefined()
  })

  it('重新開啟資料庫後資料仍在', async () => {
    const { factory, storage } = setup()
    const file = sampleFile('主題', 100)
    await storage.saveFile(file)
    const reopened = createIndexedDbStorage(factory, 'test')
    expect(await reopened.getFile(file.id)).toEqual(file)
  })
})
