import {
  Bytes,
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  setDoc,
  where,
  writeBatch,
  type Firestore,
} from 'firebase/firestore'
import type { MindFile } from '../core/model'
import type { Palette } from '../core/palette'
import type { ShortcutSettings } from '../core/shortcuts'
import type { RemoteChange, RemoteStore, SettingsRemote, ShortcutRemote } from './remote'

interface AssetDoc {
  fileId: string
  type: string
  data: Bytes
  updatedAt: number
}

/** 資料放在 users/{uid}/files 與 users/{uid}/assets */
export function createFirestoreRemote(db: Firestore, uid: string): RemoteStore {
  const files = collection(db, 'users', uid, 'files')
  const assets = collection(db, 'users', uid, 'assets')
  return {
    watchFiles(onChange, onError) {
      return onSnapshot(
        files,
        (snapshot) => {
          const changes = snapshot.docChanges().map(
            (change): RemoteChange =>
              change.type === 'removed'
                ? { type: 'deleted', id: change.doc.id }
                : { type: 'saved', file: change.doc.data() as MindFile },
          )
          onChange(changes)
        },
        onError,
      )
    },
    updateFile: (id, update) =>
      runTransaction(db, async (transaction) => {
        const ref = doc(files, id)
        const snapshot = await transaction.get(ref)
        const next = update(snapshot.exists() ? (snapshot.data() as MindFile) : undefined)
        if (next) transaction.set(ref, next)
        return next
      }),
    async deleteFile(id) {
      const batch = writeBatch(db)
      batch.delete(doc(files, id))
      for (const asset of (await getDocs(query(assets, where('fileId', '==', id)))).docs) batch.delete(asset.ref)
      await batch.commit()
    },
    async saveAsset(asset) {
      const data: AssetDoc = {
        fileId: asset.fileId,
        type: asset.blob.type,
        data: Bytes.fromUint8Array(new Uint8Array(await asset.blob.arrayBuffer())),
        updatedAt: asset.updatedAt,
      }
      await setDoc(doc(assets, asset.id), data)
    },
    async getAsset(id) {
      const snapshot = await getDoc(doc(assets, id))
      if (!snapshot.exists()) return undefined
      const data = snapshot.data() as AssetDoc
      const blob = new Blob([new Uint8Array(data.data.toUint8Array())], { type: data.type })
      return { id, fileId: data.fileId, blob, updatedAt: data.updatedAt }
    },
  }
}

/** 個人設定放在 users/{uid}/settings/{name} */
export function createFirestoreSettingsRemote<T extends object>(db: Firestore, uid: string, name: string): SettingsRemote<T> {
  const ref = doc(db, 'users', uid, 'settings', name)
  return {
    watch: (onChange, onError) =>
      onSnapshot(ref, (snapshot) => onChange(snapshot.exists() ? snapshot.data() : undefined), onError),
    update: (update) =>
      runTransaction(db, async (transaction) => {
        const snapshot = await transaction.get(ref)
        const next = update(snapshot.exists() ? snapshot.data() : undefined)
        if (next) transaction.set(ref, next)
      }),
  }
}

/** 快捷鍵設定放在 users/{uid}/settings/shortcuts */
export function createFirestoreShortcutRemote(db: Firestore, uid: string): ShortcutRemote {
  const remote = createFirestoreSettingsRemote<ShortcutSettings>(db, uid, 'shortcuts')
  return { watchShortcutSettings: remote.watch, updateShortcutSettings: remote.update }
}

/** 色票放在 users/{uid}/settings/palette */
export function createFirestorePaletteRemote(db: Firestore, uid: string): SettingsRemote<Palette> {
  return createFirestoreSettingsRemote<Palette>(db, uid, 'palette')
}
