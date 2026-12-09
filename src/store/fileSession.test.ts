import { IDBFactory } from 'fake-indexeddb'
import { describe, expect, it } from 'vitest'
import { createFile } from '../core/operations'
import { createIndexedDbStorage } from '../storage/indexedDbStorage'
import { createEditorStore, currentFile } from './editorStore'
import { createFileSession, NEW_FILE_TITLE, NEW_ROOT_TEXT, newFile } from './fileSession'

const DELAY = 20
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

function setup() {
  const storage = createIndexedDbStorage(new IDBFactory(), 'test')
  const store = createEditorStore(createFile('暫存'))
  const session = createFileSession(store, storage, { delay: DELAY })
  const file = () => currentFile(store.getState())
  return { storage, store, session, file }
}

describe('fileSession', () => {
  it('沒有檔案時 start 新增並儲存一個檔案', async () => {
    const { storage, session, file } = setup()
    await session.start()
    expect(file().title).toBe(NEW_FILE_TITLE)
    expect(file().canvases[0].nodes[file().canvases[0].rootId].content).toEqual([{ type: 'text', text: NEW_ROOT_TEXT }])
    expect((await storage.listFiles()).map((f) => f.id)).toEqual([file().id])
  })

  it('start 開啟最近更新的檔案，重複呼叫只執行一次', async () => {
    const { storage, session, file } = setup()
    const older = { ...newFile(100), title: '舊' }
    const newer = { ...newFile(200), title: '新' }
    await storage.saveFile(older)
    await storage.saveFile(newer)
    await Promise.all([session.start(), session.start()])
    expect(file().id).toBe(newer.id)
    expect(await storage.listFiles()).toHaveLength(2)
  })

  it('編輯停止後延遲自動存檔', async () => {
    const { storage, store, session, file } = setup()
    await session.start()
    store.addChild()
    expect(await storage.getFile(file().id)).not.toEqual(file())
    await wait(DELAY * 3)
    expect(await storage.getFile(file().id)).toEqual(file())
  })

  it('flush 立即儲存', async () => {
    const { storage, store, session, file } = setup()
    await session.start()
    store.addChild()
    await session.flush()
    expect(await storage.getFile(file().id)).toEqual(file())
  })

  it('open 先存目前檔案，再開啟指定檔案並重設復原紀錄', async () => {
    const { storage, store, session, file } = setup()
    await session.start()
    const other = newFile(100)
    await storage.saveFile(other)
    const firstId = file().id
    store.addChild()
    const edited = file()
    await session.open(other.id)
    expect(file()).toEqual(other)
    expect(store.getState().history.past).toHaveLength(0)
    expect(await storage.getFile(firstId)).toEqual(edited)
  })

  it('create 新增檔案並開啟', async () => {
    const { storage, session, file } = setup()
    await session.start()
    const firstId = file().id
    await session.create()
    expect(file().id).not.toBe(firstId)
    expect(await storage.listFiles()).toHaveLength(2)
  })

  it('rename 目前檔案時更新畫面與儲存，且不新增復原紀錄', async () => {
    const { storage, store, session, file } = setup()
    await session.start()
    await session.rename(file().id, '專案')
    expect(file().title).toBe('專案')
    expect(store.getState().history.past).toHaveLength(0)
    expect((await storage.getFile(file().id))?.title).toBe('專案')
  })

  it('rename 其他檔案時只修改儲存', async () => {
    const { storage, session, file } = setup()
    await session.start()
    const other = newFile(100)
    await storage.saveFile(other)
    await session.rename(other.id, '其他')
    expect((await storage.getFile(other.id))?.title).toBe('其他')
    expect(file().title).toBe(NEW_FILE_TITLE)
  })

  it('remove 其他檔案時保留目前檔案', async () => {
    const { storage, session, file } = setup()
    await session.start()
    const other = newFile(100)
    await storage.saveFile(other)
    await session.remove(other.id)
    expect((await storage.listFiles()).map((f) => f.id)).toEqual([file().id])
  })

  it('remove 目前檔案時開啟下一個最近的檔案，且未存的變更不會寫回', async () => {
    const { storage, store, session, file } = setup()
    await session.start()
    const other = newFile(100)
    await storage.saveFile(other)
    const currentId = file().id
    store.addChild()
    await session.remove(currentId)
    await wait(DELAY * 3)
    expect(file().id).toBe(other.id)
    expect(await storage.getFile(currentId)).toBeUndefined()
  })

  it('remove 最後一個檔案時新增一個空白檔案', async () => {
    const { storage, session, file } = setup()
    await session.start()
    const onlyId = file().id
    await session.remove(onlyId)
    expect(file().id).not.toBe(onlyId)
    expect((await storage.listFiles()).map((f) => f.id)).toEqual([file().id])
  })

  it('saveImage 存到目前檔案，刪除檔案時一併刪除', async () => {
    const { session, file } = setup()
    await session.start()
    const blob = new Blob(['png'], { type: 'image/png' })
    const id = await session.saveImage(blob)
    const loaded = await session.loadImage(id)
    expect(await loaded?.text()).toBe('png')
    await session.remove(file().id)
    expect(await session.loadImage(id)).toBeUndefined()
  })

  it('importFile 儲存圖片與檔案後開啟，並先存目前檔案', async () => {
    const { storage, store, session, file } = setup()
    await session.start()
    store.addChild()
    const before = file()
    const imported = { ...newFile(300), title: '匯入' }
    const blob = new Blob(['A'], { type: 'image/png' })
    await session.importFile(imported, [{ id: 'img', blob }])
    expect(await storage.getFile(before.id)).toEqual(before)
    expect(file()).toEqual(imported)
    expect(await storage.getFile(imported.id)).toEqual(imported)
    expect((await storage.getAsset('img'))?.fileId).toBe(imported.id)
    expect(await session.loadImage('img')).toBeDefined()
  })
})
