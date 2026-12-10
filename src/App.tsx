import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { User } from 'firebase/auth'
import { MindMapCanvas } from './components/MindMapCanvas'
import { useNodeClipboard } from './components/nodeClipboard'
import { SignInScreen } from './components/SignInScreen'
import { FilePicker } from './components/FilePicker'
import { Icon } from './components/Icon'
import { MarkdownPanel } from './components/MarkdownPanel'
import { ShortcutSettingsDialog } from './components/ShortcutSettingsDialog'
import { Sidebar } from './components/Sidebar'
import { FormulaPanel } from './components/FormulaPanel'
import { ImagePanel } from './components/ImagePanel'
import { StylePanel } from './components/StylePanel'
import { MobileHistory, Toolbar, type Panel } from './components/Toolbar'
import { ToastHost } from './components/ToastHost'
import { showToast } from './components/toast'
import { createEditorStore, currentCanvas, currentFile } from './store/editorStore'
import { createFileSession, newFile } from './store/fileSession'
import { createLastSessionRecorder } from './store/lastSessionRecorder'
import { createShortcutStore } from './store/shortcutStore'
import { ShortcutStoreContext } from './components/shortcutKeys'
import type { RestoreNotice } from './store/restoreSession'
import { RESTORE_NOTICE_TEXT, restoreLastSession } from './store/restoreSession'
import type { ViewCenter } from './core/viewport'
import { useEditorState } from './store/useEditor'
import { createIndexedDbStorage } from './storage/indexedDbStorage'
import { firestore, signIn, signOutUser, watchUser } from './sync/firebase'
import { createFirestoreRemote, createFirestoreShortcutRemote } from './sync/firestoreRemote'
import { connectShortcutSync } from './sync/shortcutSync'
import { createSyncEngine } from './sync/syncEngine'
import { FONT_FAMILY } from './components/nodeAppearance'
import { useVisualViewport } from './components/useVisualViewport'

/** syncing：首次同步中，禁止操作；picking：選擇檔案；ready：已開啟檔案 */
type Status = 'syncing' | 'picking' | 'ready' | 'error'

/** 登入後的工作區：本機快照依帳號分開，並與雲端同步 */
function Workspace({ uid, account }: { uid: string; account: string }) {
  const [store] = useState(() => createEditorStore(newFile()))
  const [tooLarge, setTooLarge] = useState<string[]>([])
  const [local] = useState(() => createIndexedDbStorage(indexedDB, `mind-tool-v4-${uid}`))
  const [engine] = useState(() =>
    createSyncEngine(local, createFirestoreRemote(firestore, uid), {
      onTooLarge: setTooLarge,
    }),
  )
  const [session] = useState(() => createFileSession(store, engine.storage))
  const [recorder] = useState(() => createLastSessionRecorder(store, local))
  const [shortcuts] = useState(() => createShortcutStore(local))
  const [status, setStatus] = useState<Status>('syncing')
  /** 還原的畫面位置，只用於還原時的畫布 */
  const [restored, setRestored] = useState<{ key: string; view: ViewCenter } | null>(null)
  const noticeRef = useRef<RestoreNotice | null>(null)
  const [cover, setCover] = useState(0)
  const [collapsed, setCollapsed] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [markdownOpen, setMarkdownOpen] = useState(false)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const [panel, setPanel] = useState<Panel | null>(null)
  const closePanel = useCallback(() => setPanel(null), [])
  const closeDrawer = useCallback(() => setDrawerOpen(false), [])
  const closeMarkdown = useCallback(() => setMarkdownOpen(false), [])
  const closeShortcuts = useCallback(() => setShortcutsOpen(false), [])
  const editorState = useEditorState(store)
  const fileId = currentFile(editorState).id
  const { id: canvasId, layout, title: canvasTitle } = currentCanvas(editorState)
  const viewKey = `${fileId}:${canvasId}:${layout}`
  if (restored && restored.key !== viewKey) setRestored(null)
  const imageIo = useMemo(() => ({ load: session.loadImage, save: session.saveImage }), [session])
  useNodeClipboard(store, imageIo)

  /** 先確認可以使用本機儲存，再開始同步；首次同步結束（完成、離線、失敗或逾時）後還原上次操作紀錄，沒有時選擇檔案 */
  useEffect(() => {
    let active = true
    let stop: (() => void) | undefined
    session.list().then(
      () => {
        if (!active) return
        stop = engine.connect(session)
        void engine
          .firstSync()
          .then(() => restoreLastSession(store, session, local))
          .catch(() => null)
          .then((result) => {
            if (!active) return
            if (!result) {
              setStatus('picking')
              return
            }
            const state = store.getState()
            const canvas = currentCanvas(state)
            setRestored({ key: `${currentFile(state).id}:${canvas.id}:${canvas.layout}`, view: result.view })
            noticeRef.current = result.notice ?? null
            setStatus('ready')
          })
      },
      () => active && setStatus('error'),
    )
    return () => {
      active = false
      stop?.()
    }
  }, [engine, session, store, local])

  useEffect(() => {
    void shortcuts.load().catch(() => undefined)
    return connectShortcutSync(shortcuts, createFirestoreShortcutRemote(firestore, uid))
  }, [shortcuts, uid])

  useEffect(() => {
    const notice = noticeRef.current
    if (status !== 'ready' || !notice) return
    noticeRef.current = null
    showToast(RESTORE_NOTICE_TEXT[notice])
  }, [status])

  useEffect(() => {
    if (status === 'ready') return recorder.start()
  }, [status, recorder])

  useEffect(() => {
    const flush = () => {
      void session.flush()
      void recorder.flush()
    }
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flush()
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('pagehide', flush)
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('pagehide', flush)
    }
  }, [session, recorder])

  const signOut = async () => {
    await Promise.all([session.flush(), recorder.flush()])
    await signOutUser()
  }

  return status === 'ready' ? (
    <ShortcutStoreContext value={shortcuts}>
      <Sidebar
        store={store}
        session={session}
        account={account}
        collapsed={collapsed}
        onToggleCollapsed={() => setCollapsed((value) => !value)}
        drawerOpen={drawerOpen}
        onCloseDrawer={closeDrawer}
        onOpenMarkdown={() => setMarkdownOpen(true)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        onSignOut={() => void signOut()}
      />
      <div className="flex min-w-0 flex-1 flex-col mobile:flex-col-reverse">
        <Toolbar store={store} session={session} panel={panel} onPanelChange={setPanel} />
        <ToastHost />
        {tooLarge.length > 0 && (
          <p className="m-0 border-b border-b-warn-line bg-warn-bg px-3 py-1.5 text-13 text-warn-text">
            {tooLarge.map((title) => `「${title}」`).join('、')}檔案太大，無法同步，資料保留在本機。
          </p>
        )}
        <div className="relative flex min-h-0 flex-1">
          <main className="min-w-0 flex-1">
            <MindMapCanvas
              key={viewKey}
              store={store}
              loadImage={session.loadImage}
              saveImage={session.saveImage}
              bottomInset={cover}
              onViewChange={recorder.setView}
              initialView={restored?.view}
            />
          </main>
          {panel === 'style' && <StylePanel store={store} onClose={closePanel} onCoverChange={setCover} />}
          {panel === 'formula' && <FormulaPanel store={store} onClose={closePanel} onCoverChange={setCover} />}
          {panel === 'image' && (
            <ImagePanel store={store} session={session} onClose={closePanel} onCoverChange={setCover} />
          )}
        </div>
        <header className="hidden h-13 flex-none items-center border-b border-b-line-soft bg-surface px-1 mobile:flex">
          <button
            type="button"
            aria-label="開啟側欄"
            className="flex size-11 flex-none cursor-pointer items-center justify-center rounded-xl border-none bg-transparent p-0 text-icon"
            onClick={() => setDrawerOpen(true)}
          >
            <Icon name="menu" size={22} />
          </button>
          <div className="min-w-0 flex-1 truncate text-center text-15 font-semibold">
            {currentFile(editorState).title}
            <span className="font-normal text-subtle">・{canvasTitle}</span>
          </div>
          <MobileHistory store={store} />
        </header>
      </div>
      {markdownOpen && <MarkdownPanel store={store} session={session} onClose={closeMarkdown} />}
      {shortcutsOpen && <ShortcutSettingsDialog onClose={closeShortcuts} />}
    </ShortcutStoreContext>
  ) : status === 'picking' ? (
    <>
      <ToastHost />
      <FilePicker session={session} onOpened={() => setStatus('ready')} />
    </>
  ) : (
    <p className="m-auto p-4 text-center text-muted">
      {status === 'syncing' ? '正在同步雲端檔案…' : '無法開啟瀏覽器儲存空間，請確認瀏覽器允許網站儲存資料後重新整理。'}
    </p>
  )
}

function App() {
  const [user, setUser] = useState<User | null | undefined>(undefined)
  useVisualViewport()
  useEffect(() => watchUser(setUser), [])

  return (
    <div className="fixed inset-x-0 top-[var(--app-top,0)] flex h-[var(--app-height,100%)]" style={{ fontFamily: FONT_FAMILY }}>
      {user === undefined ? (
        <p className="m-auto p-4 text-center text-muted">載入中…</p>
      ) : user === null ? (
        <SignInScreen onSignIn={signIn} />
      ) : (
        <Workspace key={user.uid} uid={user.uid} account={user.displayName ?? user.email ?? '我的帳號'} />
      )}
    </div>
  )
}

export default App
