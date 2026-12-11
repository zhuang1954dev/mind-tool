import { IDBFactory } from 'fake-indexeddb'
import { describe, expect, it } from 'vitest'
import { createFile } from '../core/operations'
import { createIndexedDbStorage, deleteIndexedDbStorage } from './indexedDbStorage'

/** 同 origin 其他頁面的 script：直接開啟同名資料庫讀出檔案 */
async function attackerRead(factory: IDBFactory, name: string): Promise<unknown[]> {
  const exists = (await factory.databases()).some((db) => db.name === name)
  if (!exists) return []
  return new Promise((resolve, reject) => {
    const request = factory.open(name)
    request.onsuccess = () => {
      const db = request.result
      const all = db.transaction('files', 'readonly').objectStore('files').getAll()
      all.onsuccess = () => {
        db.close()
        resolve(all.result)
      }
      all.onerror = () => reject(all.error)
    }
    request.onerror = () => reject(request.error)
  })
}

describe('deleteIndexedDbStorage', () => {
  it('連線開著時也能刪除，之後同 origin 其他 script 讀不到內容 (#30)', async () => {
    const factory = new IDBFactory()
    const name = 'mind-tool-v4-uid-1'
    const storage = createIndexedDbStorage(factory, name)
    await storage.saveFile(createFile('機密心智圖', 100))
    expect(await attackerRead(factory, name)).toHaveLength(1)

    await deleteIndexedDbStorage(factory, name)

    expect(await attackerRead(factory, name)).toEqual([])
  })
})
