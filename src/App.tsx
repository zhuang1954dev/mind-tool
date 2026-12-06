import { useState } from 'react'
import { MindMapCanvas } from './components/MindMapCanvas'
import { Toolbar } from './components/Toolbar'
import { createFile } from './core/operations'
import { createEditorStore } from './store/editorStore'
import { FONT_FAMILY } from './components/nodeAppearance'
import './App.css'

function App() {
  const [store] = useState(() => createEditorStore(createFile('中心主題')))
  return (
    <div className="app" style={{ fontFamily: FONT_FAMILY }}>
      <Toolbar store={store} />
      <main className="app-canvas">
        <MindMapCanvas store={store} />
      </main>
    </div>
  )
}

export default App
