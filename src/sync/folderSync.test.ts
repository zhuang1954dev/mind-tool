import { IDBFactory } from 'fake-indexeddb'
import { describe, expect, it } from 'vitest'
import { createFolder, renameFolder, setFolderColor, setFolderPinned } from '../core/folders'
import type { Folder } from '../core/model'
import { createIndexedDbStorage } from '../storage/indexedDbStorage'
import { createFolderSync } from './folderSync'
import type { FolderChange, FolderRemote } from './remote'

const copy = <T,>(value: T): T => structuredClone(value)
const noEvents = { addEventListener: () => {}, removeEventListener: () => {} }

/** 記憶體中的雲端；資料夾直接放入 folders 模擬其他裝置的寫入 */
function fakeRemote() {
  const folders = new Map<string, unknown>()
  const watchers = new Set<(changes: FolderChange[]) => void>()
  let online = true
  const emit = (changes: FolderChange[]) => watchers.forEach((watch) => watch(copy(changes)))
  const check = () => {
    if (!online) throw new Error('offline')
  }
  const remote: FolderRemote = {
    watchFolders(onChange) {
      watchers.add(onChange)
      onChange([...folders].map(([id, folder]) => ({ type: 'saved', id, folder: copy(folder) })))
      return () => watchers.delete(onChange)
    },
    async updateFolder(id, update) {
      check()
      const next = update(folders.has(id) ? copy(folders.get(id)) : undefined)
      if (next) {
        folders.set(id, copy(next))
        emit([{ type: 'saved', id, folder: next }])
      }
      return next
    },
    async deleteFolder(id) {
      check()
      folders.delete(id)
      emit([{ type: 'deleted', id }])
    },
  }
  return {
    remote,
    folders,
    setOnline: (value: boolean) => {
      online = value
    },
    /** 其他裝置寫入 */
    otherSave: (folder: Folder) => {
      folders.set(folder.id, copy(folder))
      emit([{ type: 'saved', id: folder.id, folder }])
    },
    otherDelete: (id: string) => {
      folders.delete(id)
      emit([{ type: 'deleted', id }])
    },
  }
}

function device(cloud: ReturnType<typeof fakeRemote>, factory = new IDBFactory()) {
  const local = createIndexedDbStorage(factory, 'test')
  const sync = createFolderSync(local, cloud.remote, { events: noEvents, onError: () => {} })
  return { local, sync, factory }
}

describe('資料夾同步', () => {
  it('本機新增的資料夾上傳到雲端，不再待上傳', async () => {
    const cloud = fakeRemote()
    const { local, sync } = device(cloud)
    sync.connect()
    const folder = createFolder(100, '工作')
    await sync.storage.saveFolder(folder)
    await sync.idle()
    expect(cloud.folders.get(folder.id)).toEqual(folder)
    expect((await local.listFolderSyncRecords()).every((r) => !r.pending)).toBe(true)
  })

  it('兩台裝置各自新增的資料夾都保留', async () => {
    const cloud = fakeRemote()
    const a = device(cloud)
    const b = device(cloud)
    a.sync.connect()
    b.sync.connect()
    await a.sync.storage.saveFolder(createFolder(100, '甲'))
    await b.sync.storage.saveFolder(createFolder(100, '乙'))
    await a.sync.idle()
    await b.sync.idle()
    await a.sync.idle()
    const names = async (local: typeof a.local) => (await local.listFolders()).map((f) => f.name).sort()
    expect(await names(a.local)).toEqual(['乙', '甲'])
    expect(await names(b.local)).toEqual(['乙', '甲'])
  })

  it('兩邊都改同一個資料夾：名稱、底色、釘選以修改時間較晚的為準', async () => {
    const cloud = fakeRemote()
    const folder = createFolder(100, '工作')
    cloud.folders.set(folder.id, folder)
    const { local, sync } = device(cloud)
    const stop = sync.connect()
    await sync.idle()
    stop()
    // 離線時本機改名（時間 300），其他裝置之後改底色並釘選（時間 400）
    await local.saveFolder(renameFolder(folder, '本機名稱', 300))
    cloud.folders.set(folder.id, setFolderPinned(setFolderColor(folder, '#ff0000', 400), true, 400))
    sync.connect()
    await sync.idle()
    expect(await local.listFolders()).toEqual([cloud.folders.get(folder.id)])
    expect(cloud.folders.get(folder.id)).toMatchObject({ name: '工作', color: '#ff0000', pinned: true })
  })

  it('只有一邊改過時取改過的那邊', async () => {
    const cloud = fakeRemote()
    const folder = createFolder(100, '工作')
    cloud.folders.set(folder.id, folder)
    const { local, sync } = device(cloud)
    const stop = sync.connect()
    await sync.idle()
    stop()
    await local.saveFolder(renameFolder(folder, '本機名稱', 300))
    sync.connect()
    await sync.idle()
    expect(cloud.folders.get(folder.id)).toMatchObject({ name: '本機名稱' })
  })

  it('其他裝置刪除資料夾，本機同步後也刪除', async () => {
    const cloud = fakeRemote()
    const folder = createFolder(100, '工作')
    cloud.folders.set(folder.id, folder)
    const { local, sync } = device(cloud)
    sync.connect()
    await sync.idle()
    cloud.otherDelete(folder.id)
    await sync.idle()
    expect(await local.listFolders()).toEqual([])
  })

  it('離線期間其他裝置刪除的資料夾，重新連線時也刪除', async () => {
    const cloud = fakeRemote()
    const folder = createFolder(100, '工作')
    cloud.folders.set(folder.id, folder)
    const { local, sync } = device(cloud)
    const stop = sync.connect()
    await sync.idle()
    stop()
    cloud.folders.delete(folder.id)
    sync.connect()
    await sync.idle()
    expect(await local.listFolders()).toEqual([])
  })

  it('本機刪除送到雲端；離線時排隊，重新連線後補送', async () => {
    const cloud = fakeRemote()
    const folder = createFolder(100, '工作')
    cloud.folders.set(folder.id, folder)
    const { local, sync } = device(cloud)
    const stop = sync.connect()
    await sync.idle()
    cloud.setOnline(false)
    await sync.storage.deleteFolder(folder.id)
    await sync.idle()
    expect(cloud.folders.has(folder.id)).toBe(true)
    stop()
    cloud.setOnline(true)
    sync.connect()
    await sync.idle()
    expect(cloud.folders.has(folder.id)).toBe(false)
    expect(await local.listFolderSyncRecords()).toEqual([])
  })

  it('雲端資料夾結構不符時不讀取，本機版本保留；不正確的底色移除', async () => {
    const cloud = fakeRemote()
    const folder = createFolder(100, '工作')
    const { local, sync } = device(cloud)
    sync.connect()
    await sync.storage.saveFolder(folder)
    await sync.idle()
    cloud.otherSave({ ...folder, name: 123 } as unknown as Folder)
    await sync.idle()
    expect(await local.listFolders()).toEqual([folder])
    cloud.otherSave({ ...folder, color: 'abc', updatedAt: 500 })
    await sync.idle()
    expect(await local.listFolders()).toEqual([{ ...folder, updatedAt: 500 }])
  })
})
