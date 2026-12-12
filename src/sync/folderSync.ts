import { mergeFolder, readFolder, sameFolder } from '../core/folders'
import type { Folder } from '../core/model'
import type { FolderStorage, FolderSyncStorage } from '../storage/storage'
import type { FolderRemote } from './remote'

export interface FolderSync {
  /** 給介面使用的資料夾存取：寫入後自動上傳 */
  storage: FolderStorage
  /** 開始同步：監聽雲端、上傳待上傳的資料夾、恢復連線時補送；回傳停止同步的函式 */
  connect(): () => void
  /** 等目前排入的同步工作都完成 */
  idle(): Promise<void>
}

interface Options {
  onError?: (error: unknown) => void
  events?: Pick<Window, 'addEventListener' | 'removeEventListener'>
}

/**
 * 資料夾與雲端同步：一個資料夾一份雲端文件，逐一合併。
 * 兩邊各自新增都保留；兩邊都改過以修改時間較晚的為準；刪除在其他裝置同步後也刪除
 */
export function createFolderSync(
  local: FolderStorage & FolderSyncStorage,
  remote: FolderRemote,
  { onError = console.error, events = typeof window === 'undefined' ? undefined : window }: Options = {},
): FolderSync {
  let queue: Promise<void> = Promise.resolve()
  let pushQueued = false
  /** 收到雲端第一份清單後才開始上傳 */
  let ready = false

  const run = (task: () => Promise<void>) => {
    queue = queue.then(task).catch(onError)
  }

  const recordOf = async (id: string) => (await local.listFolderSyncRecords()).find((record) => record.folderId === id)
  const folderOf = async (id: string) => (await local.listFolders()).find((folder) => folder.id === id)

  /** 把雲端版本合併進本機並記為上次同步版本；合併結果與雲端不同時回傳 true（需要再上傳） */
  const absorb = async (incoming: Folder): Promise<boolean> => {
    const record = await recordOf(incoming.id)
    if (record?.deleted) return false
    const current = await folderOf(incoming.id)
    const merged = current ? mergeFolder(record?.base, current, incoming) : incoming
    if (!current || !sameFolder(merged, current)) await local.saveFolder(merged)
    await local.markFolderSynced(incoming)
    return !sameFolder(merged, incoming)
  }

  const pushFolder = async (id: string) => {
    const record = await recordOf(id)
    if (!record?.pending) return
    if (record.deleted) {
      await remote.deleteFolder(id)
      await local.forgetFolder(id)
      return
    }
    const folder = await folderOf(id)
    if (!folder) return
    const written = await remote.updateFolder(id, (server) => {
      if (server === undefined) return record.base ? undefined : folder
      const valid = readFolder(server)
      return valid ? mergeFolder(record.base, folder, valid) : folder
    })
    if (!written) await local.forgetFolder(id)
    else if (await absorb(written)) push()
  }

  const push = () => {
    if (pushQueued || !ready) return
    pushQueued = true
    run(async () => {
      pushQueued = false
      for (const record of await local.listFolderSyncRecords()) {
        try {
          await pushFolder(record.folderId)
        } catch (error) {
          onError(error)
        }
      }
    })
  }

  const storage: FolderStorage = {
    listFolders: () => local.listFolders(),
    async saveFolder(folder) {
      await local.saveFolder(folder)
      push()
    },
    async deleteFolder(id) {
      await local.deleteFolder(id)
      push()
    },
  }

  return {
    storage,
    connect() {
      let stopWatch = () => {}
      let failed = false
      const watch = () => {
        failed = false
        let synced: string[] = []
        run(async () => {
          synced = (await local.listFolderSyncRecords()).filter((r) => r.base && !r.deleted).map((r) => r.folderId)
        })
        let first = true
        stopWatch = remote.watchFolders(
          (changes) => {
            const initial = first
            first = false
            run(async () => {
              if (initial) {
                // 連線前同步過、但雲端已沒有的資料夾視為已在其他裝置刪除
                const remoteIds = new Set(changes.flatMap((c) => (c.type === 'saved' ? [c.id] : [])))
                for (const id of synced) if (!remoteIds.has(id)) await local.forgetFolder(id)
              }
              for (const change of changes) {
                if (change.type === 'deleted') {
                  await local.forgetFolder(change.id)
                  continue
                }
                const folder = readFolder(change.folder)
                if (folder && folder.id === change.id && (await absorb(folder))) push()
              }
              if (initial) {
                ready = true
                push()
              }
            })
          },
          (error) => {
            failed = true
            onError(error)
          },
        )
      }
      watch()
      const onOnline = () => {
        if (failed) {
          stopWatch()
          watch()
        }
        push()
      }
      events?.addEventListener('online', onOnline)
      return () => {
        stopWatch()
        events?.removeEventListener('online', onOnline)
        ready = false
      }
    },
    async idle() {
      let current: Promise<void>
      do {
        current = queue
        await current
      } while (current !== queue)
    },
  }
}
