import { useEffect, useMemo, useState } from 'react'
import type { User } from 'firebase/auth'
import { MindMapCanvas } from './components/MindMapCanvas'
import { useNodeClipboard } from './components/nodeClipboard'
import { SignInScreen } from './components/SignInScreen'
import { CanvasTabs } from './components/CanvasTabs'
import { Toolbar } from './components/Toolbar'
import { createEditorStore, currentCanvas, currentFile } from './store/editorStore'
import { createFileSession, newFile } from './store/fileSession'
import { useEditorState } from './store/useEditor'
import { createIndexedDbStorage } from './storage/indexedDbStorage'
import { firestore, signIn, signOutUser, watchUser } from './sync/firebase'
import { createFirestoreRemote } from './sync/firestoreRemote'
import { createSyncEngine } from './sync/syncEngine'
import { FONT_FAMILY } from './components/nodeAppearance'
import { useVisualViewport } from './components/useVisualViewport'
import './App.css'

type Status = 'loading' | 'ready' | 'error'

/** 登入後的工作區：本機快照依帳號分開，並與雲端同步 */
function Workspace({ uid }: { uid: string }) {
  const [store] = useState(() => createEditorStore(newFile()))
  const [tooLarge, setTooLarge] = useState<string[]>([])
  const [engine] = useState(() =>
    createSyncEngine(createIndexedDbStorage(indexedDB, `mind-tool-v4-${uid}`), createFirestoreRemote(firestore, uid), {
      onTooLarge: setTooLarge,
    }),
  )
  const [session] = useState(() => createFileSession(store, engine.storage))
  const [status, setStatus] = useState<Status>('loading')
  const [cover, setCover] = useState(0)
  const editorState = useEditorState(store)
  const fileId = currentFile(editorState).id
  const { id: canvasId, layout } = currentCanvas(editorState)
  const imageIo = useMemo(() => ({ load: session.loadImage, save: session.saveImage }), [session])
  useNodeClipboard(store, imageIo)

  useEffect(() => {
    session.start().then(
      () => setStatus('ready'),
      () => setStatus('error'),
    )
  }, [session])

  useEffect(() => {
    if (status !== 'ready') return
    return engine.connect(session)
  }, [engine, session, status])

  useEffect(() => {
    const flush = () => void session.flush()
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flush()
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('pagehide', flush)
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('pagehide', flush)
    }
  }, [session])

  const signOut = async () => {
    await session.flush()
    await signOutUser()
  }

  return status === 'ready' ? (
    <>
      <Toolbar store={store} session={session} onCoverChange={setCover} onSignOut={() => void signOut()} />
      <CanvasTabs store={store} />
      {tooLarge.length > 0 && (
        <p className="sync-warning">
          {tooLarge.map((title) => `「${title}」`).join('、')}檔案太大，無法同步，資料保留在本機。
        </p>
      )}
      <main className="app-canvas">
        <MindMapCanvas
          key={`${fileId}:${canvasId}:${layout}`}
          store={store}
          loadImage={session.loadImage}
          saveImage={session.saveImage}
          bottomInset={cover}
        />
      </main>
    </>
  ) : (
    <p className="app-message">
      {status === 'loading' ? '載入中…' : '無法開啟瀏覽器儲存空間，請確認瀏覽器允許網站儲存資料後重新整理。'}
    </p>
  )
}

function App() {
  const [user, setUser] = useState<User | null | undefined>(undefined)
  useVisualViewport()
  useEffect(() => watchUser(setUser), [])

  return (
    <div className="app" style={{ fontFamily: FONT_FAMILY }}>
      {user === undefined ? (
        <p className="app-message">載入中…</p>
      ) : user === null ? (
        <SignInScreen onSignIn={signIn} />
      ) : (
        <Workspace key={user.uid} uid={user.uid} />
      )}
    </div>
  )
}

export default App
