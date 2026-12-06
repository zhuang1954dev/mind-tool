import type { MindFile } from '../core/model'
import type { Asset, FileSummary, MindStorage } from './storage'

const DB_NAME = 'mind-tool-v2'
const DB_VERSION = 1
const FILES = 'files'
const ASSETS = 'assets'
const BY_FILE = 'fileId'

function result<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function completion(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error)
    transaction.onabort = () => reject(transaction.error)
  })
}

function openDatabase(factory: IDBFactory, name: string): Promise<IDBDatabase> {
  const request = factory.open(name, DB_VERSION)
  request.onupgradeneeded = () => {
    const db = request.result
    db.createObjectStore(FILES, { keyPath: 'id' })
    db.createObjectStore(ASSETS, { keyPath: 'id' }).createIndex(BY_FILE, BY_FILE)
  }
  return result(request)
}

export function createIndexedDbStorage(
  factory: IDBFactory = indexedDB,
  name: string = DB_NAME,
): MindStorage {
  let database: Promise<IDBDatabase> | null = null
  const db = () => (database ??= openDatabase(factory, name))

  const read = async <T>(store: string, run: (s: IDBObjectStore) => IDBRequest<T>) => {
    const transaction = (await db()).transaction(store, 'readonly')
    return result(run(transaction.objectStore(store)))
  }

  const write = async (stores: string[], run: (t: IDBTransaction) => void) => {
    const transaction = (await db()).transaction(stores, 'readwrite')
    const done = completion(transaction)
    run(transaction)
    await done
  }

  return {
    async listFiles(): Promise<FileSummary[]> {
      const files = await read<MindFile[]>(FILES, (s) => s.getAll())
      return files
        .map(({ id, title, updatedAt }) => ({ id, title, updatedAt }))
        .sort((a, b) => b.updatedAt - a.updatedAt)
    },
    getFile: (id) => read<MindFile | undefined>(FILES, (s) => s.get(id)),
    saveFile: (file) => write([FILES], (t) => t.objectStore(FILES).put(file)),
    deleteFile: (id) =>
      write([FILES, ASSETS], (t) => {
        t.objectStore(FILES).delete(id)
        const assets = t.objectStore(ASSETS)
        assets.index(BY_FILE).getAllKeys(id).onsuccess = (e) => {
          for (const key of (e.target as IDBRequest<IDBValidKey[]>).result) assets.delete(key)
        }
      }),
    saveAsset: (asset) => write([ASSETS], (t) => t.objectStore(ASSETS).put(asset)),
    getAsset: (id) => read<Asset | undefined>(ASSETS, (s) => s.get(id)),
  }
}
