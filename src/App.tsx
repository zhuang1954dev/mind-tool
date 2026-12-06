import { useEffect, useMemo, useState } from 'react'
import { MindMapCanvas } from './components/MindMapCanvas'
import { useNodeClipboard } from './components/nodeClipboard'
import { Toolbar } from './components/Toolbar'
import { createEditorStore, currentFile } from './store/editorStore'
import { createFileSession, newFile } from './store/fileSession'
import { useEditorState } from './store/useEditor'
import { createIndexedDbStorage } from './storage/indexedDbStorage'
import { FONT_FAMILY } from './components/nodeAppearance'
import { useVisualViewport } from './components/useVisualViewport'
import './App.css'

type Status = 'loading' | 'ready' | 'error'

function App() {
  const [store] = useState(() => createEditorStore(newFile()))
  const [session] = useState(() => createFileSession(store, createIndexedDbStorage()))
  const [status, setStatus] = useState<Status>('loading')
  const [cover, setCover] = useState(0)
  const { id: fileId, layout } = currentFile(useEditorState(store))
  const imageIo = useMemo(() => ({ load: session.loadImage, save: session.saveImage }), [session])
  useVisualViewport()
  useNodeClipboard(store, imageIo)

  useEffect(() => {
    session.start().then(
      () => setStatus('ready'),
      () => setStatus('error'),
    )
  }, [session])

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

  return (
    <div className="app" style={{ fontFamily: FONT_FAMILY }}>
      {status === 'ready' ? (
        <>
          <Toolbar store={store} session={session} onCoverChange={setCover} />
          <main className="app-canvas">
            <MindMapCanvas
              key={`${fileId}:${layout}`}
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
      )}
    </div>
  )
}

export default App
