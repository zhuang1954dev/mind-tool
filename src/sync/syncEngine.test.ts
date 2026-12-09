import { IDBFactory } from 'fake-indexeddb'
import { describe, expect, it } from 'vitest'
import type { MindFile } from '../core/model'
import { replaceCanvas, updateContent } from '../core/operations'
import { createIndexedDbStorage } from '../storage/indexedDbStorage'
import type { Asset } from '../storage/storage'
import { createEditorStore, currentFile } from '../store/editorStore'
import { createFileSession, newFile } from '../store/fileSession'
import type { RemoteChange, RemoteStore } from './remote'
import { createSyncEngine, MAX_FILE_BYTES } from './syncEngine'

const DELAY = 10
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const text = (value: string) => [{ type: 'text' as const, text: value }]
const copy = <T,>(value: T): T => structuredClone(value)

/** 記憶體中的雲端；other* 模擬其他裝置的寫入 */
function fakeRemote() {
  const files = new Map<string, MindFile>()
  const assets = new Map<string, Asset>()
  const watchers = new Set<(changes: RemoteChange[]) => void>()
  let online = true
  const emit = (changes: RemoteChange[]) => watchers.forEach((watch) => watch(copy(changes)))
  const check = () => {
    if (!online) throw new Error('offline')
  }
  const store: RemoteStore = {
    watchFiles(onChange) {
      watchers.add(onChange)
      onChange([...files.values()].map((file) => ({ type: 'saved', file: copy(file) })))
      return () => watchers.delete(onChange)
    },
    async updateFile(id, update) {
      check()
      const next = update(files.has(id) ? copy(files.get(id)!) : undefined)
      if (next) {
        files.set(id, copy(next))
        emit([{ type: 'saved', file: next }])
      }
      return next
    },
    async deleteFile(id) {
      check()
      files.delete(id)
      for (const [assetId, asset] of assets) if (asset.fileId === id) assets.delete(assetId)
      emit([{ type: 'deleted', id }])
    },
    async saveAsset(asset) {
      check()
      assets.set(asset.id, asset)
    },
    async getAsset(id) {
      check()
      return assets.get(id)
    },
  }
  return {
    files,
    assets,
    store,
    setOnline: (value: boolean) => {
      online = value
    },
    otherSave(file: MindFile) {
      files.set(file.id, copy(file))
      if (online) emit([{ type: 'saved', file }])
    },
    otherDelete(id: string) {
      files.delete(id)
      if (online) emit([{ type: 'deleted', id }])
    },
  }
}

async function setup(remote = fakeRemote(), prepare?: (storage: ReturnType<typeof createIndexedDbStorage>) => Promise<void>) {
  const local = createIndexedDbStorage(new IDBFactory(), 'test')
  await prepare?.(local)
  const errors: unknown[] = []
  const tooLarge: string[][] = []
  const engine = createSyncEngine(local, remote.store, {
    onError: (error) => errors.push(error),
    onTooLarge: (titles) => tooLarge.push(titles),
  })
  const store = createEditorStore(newFile())
  const session = createFileSession(store, engine.storage, { delay: DELAY })
  await session.start()
  const stop = engine.connect(session)
  const settle = async () => {
    await session.flush()
    await wait(DELAY * 2)
    await engine.idle()
  }
  await settle()
  const file = () => currentFile(store.getState())
  return { remote, local, engine, store, session, stop, settle, file, errors, tooLarge }
}

/** 修改第一個畫布的根節點文字 */
const editRoot = (file: MindFile, value: string, now: number) => {
  const [canvas] = file.canvases
  return replaceCanvas(file, updateContent(canvas, canvas.rootId, text(value), now))
}

const label = (file: MindFile | undefined, id: string) => {
  const segment = file?.canvases[0].nodes[id]?.content[0]
  return segment?.type === 'text' ? segment.text : undefined
}

describe('syncEngine', () => {
  it('本機存檔後上傳到雲端，不再待上傳', async () => {
    const { remote, local, store, file, settle } = await setup()
    store.updateContent(file().canvases[0].rootId, text('改'))
    await settle()
    expect(label(remote.files.get(file().id), file().canvases[0].rootId)).toBe('改')
    expect((await local.listSyncRecords()).every((record) => !record.pending)).toBe(true)
  })

  it('其他裝置新增的檔案出現在本機', async () => {
    const { remote, local, settle } = await setup()
    const other = { ...newFile(100), title: '別台' }
    remote.otherSave(other)
    await settle()
    expect(await local.getFile(other.id)).toEqual(other)
    expect((await local.listSyncRecords()).find((r) => r.fileId === other.id)?.pending).toBe(false)
  })

  it('其他裝置修改目前開啟的檔案：畫面更新、復原紀錄清空、保留選取', async () => {
    const { remote, store, file, settle } = await setup()
    store.addChild()
    store.stopEditing()
    await settle()
    const child = store.getState().selectedId!
    remote.otherSave(editRoot(file(), '別台改', Date.now() + 1000))
    await settle()
    expect(label(file(), file().canvases[0].rootId)).toBe('別台改')
    expect(store.getState().history.past).toEqual([])
    expect(store.getState().selectedId).toBe(child)
  })

  it('編輯中收到其他裝置的修改，等編輯結束才套用', async () => {
    const { remote, store, file, settle, engine } = await setup()
    const rootId = file().canvases[0].rootId
    store.addChild()
    store.stopEditing()
    await settle()
    const child = store.getState().selectedId!
    store.startEditing(child)
    remote.otherSave(editRoot(file(), '別台改', Date.now() + 1000))
    await wait(DELAY * 3)
    expect(store.getState().editingId).toBe(child)
    store.updateContent(child, text('本機改'))
    store.stopEditing()
    await settle()
    await engine.idle()
    expect([label(file(), rootId), label(file(), child)]).toEqual(['別台改', '本機改'])
  })

  it('離線時兩邊改不同節點，恢復連線後合併並上傳，不會蓋掉其他裝置的修改', async () => {
    const { remote, store, file, settle, engine } = await setup()
    store.addChild()
    store.stopEditing()
    await settle()
    const child = store.getState().selectedId!
    remote.setOnline(false)
    store.updateContent(child, text('本機改'))
    await settle()
    remote.otherSave(editRoot(remote.files.get(file().id)!, '別台改', Date.now() + 1000))
    remote.setOnline(true)
    engine.push()
    await settle()
    const cloud = remote.files.get(file().id)
    expect([label(cloud, file().canvases[0].rootId), label(cloud, child)]).toEqual(['別台改', '本機改'])
    expect([label(file(), file().canvases[0].rootId), label(file(), child)]).toEqual(['別台改', '本機改'])
  })

  it('其他裝置刪除目前開啟的檔案：本機也刪除並改開其他檔案', async () => {
    const { remote, local, session, file, settle } = await setup()
    const first = file().id
    await session.create()
    await session.open(first)
    await settle()
    remote.otherDelete(first)
    await settle()
    expect(await local.getFile(first)).toBeUndefined()
    expect(file().id).not.toBe(first)
  })

  it('本機刪除檔案，雲端也刪除', async () => {
    const { remote, local, session, file, settle } = await setup()
    const first = file().id
    await session.create()
    await settle()
    await session.remove(first)
    await settle()
    expect(remote.files.has(first)).toBe(false)
    expect(await local.listSyncRecords()).toHaveLength(1)
  })

  it('其他裝置刪除檔案時本機有離線修改：刪除優先', async () => {
    const { remote, local, session, store, file, settle, engine } = await setup()
    const first = file().id
    await session.create()
    await session.open(first)
    await settle()
    remote.setOnline(false)
    store.updateContent(file().canvases[0].rootId, text('離線改'))
    await settle()
    remote.otherDelete(first)
    remote.setOnline(true)
    engine.push()
    await settle()
    expect(remote.files.has(first)).toBe(false)
    expect(await local.getFile(first)).toBeUndefined()
  })

  it('連線時：同步過但雲端已沒有的檔案刪除，沒同步過的檔案上傳', async () => {
    const synced = { ...newFile(100), title: '雲端已刪' }
    const fresh = { ...newFile(200), title: '只在本機' }
    const { remote, local } = await setup(fakeRemote(), async (storage) => {
      await storage.saveFile(synced)
      await storage.markSynced(synced)
      await storage.saveFile(fresh)
    })
    expect(await local.getFile(synced.id)).toBeUndefined()
    expect(remote.files.get(fresh.id)?.title).toBe('只在本機')
  })

  it('舊版格式（沒有畫布）的雲端檔案不讀取', async () => {
    const { remote, local, settle } = await setup()
    const old = { id: 'old', title: '舊版', rootId: 'r', nodes: {}, layout: 'mindmap', createdAt: 1, updatedAt: 1 }
    remote.otherSave(old as unknown as MindFile)
    await settle()
    expect(await local.getFile('old')).toBeUndefined()
  })

  it('圖片：本機新增的上傳，本機沒有的向雲端取得', async () => {
    const { remote, session, settle } = await setup()
    const id = await session.saveImage(new Blob(['本機圖']))
    await settle()
    expect(await remote.assets.get(id)?.blob.text()).toBe('本機圖')
    remote.assets.set('cloud', { id: 'cloud', fileId: 'f', blob: new Blob(['雲端圖']), updatedAt: 1 })
    expect(await (await session.loadImage('cloud'))?.text()).toBe('雲端圖')
  })

  it('新增節點後沒有重複上傳（雲端回傳的版本與本機相同）', async () => {
    const { remote, local, store, file, settle } = await setup()
    store.addChild()
    store.stopEditing()
    await settle()
    expect(Object.keys(remote.files.get(file().id)!.canvases[0].nodes)).toHaveLength(2)
    expect((await local.listSyncRecords()).every((record) => !record.pending)).toBe(true)
  })

  it('檔案太大時不上傳、保留待上傳並通知；變小後上傳並清除通知', async () => {
    const { remote, local, store, file, settle, tooLarge } = await setup()
    const rootId = file().canvases[0].rootId
    store.updateContent(rootId, text('x'.repeat(MAX_FILE_BYTES)))
    await settle()
    expect(label(remote.files.get(file().id), rootId)).not.toMatch(/^x+$/)
    expect(tooLarge.at(-1)).toEqual([file().title])
    expect((await local.listSyncRecords())[0].pending).toBe(true)
    store.updateContent(rootId, text('小'))
    await settle()
    expect(label(remote.files.get(file().id), rootId)).toBe('小')
    expect(tooLarge.at(-1)).toEqual([])
  })
})
