import { useState } from 'react'
import { MindMapCanvas } from './components/MindMapCanvas'
import { createFile } from './core/operations'
import { createEditorStore } from './store/editorStore'

function App() {
  const [store] = useState(() => createEditorStore(createFile('中心主題')))
  return <MindMapCanvas store={store} />
}

export default App
