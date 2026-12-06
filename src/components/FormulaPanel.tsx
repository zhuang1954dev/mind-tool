import { useEffect, useRef, useState } from 'react'
import type { EditorStore } from '../store/editorStore'
import { currentFile } from '../store/editorStore'
import { useEditorState } from '../store/useEditor'
import { renderFormula } from './formula'
import { useCoverHeight } from './useCoverHeight'
import './FormulaPanel.css'

interface Props {
  store: EditorStore
  onClose: () => void
  onCoverChange: (height: number) => void
}

export function FormulaPanel({ store, onClose, onCoverChange }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const state = useEditorState(store)
  const node = state.selectedId ? currentFile(state).nodes[state.selectedId] : undefined
  useCoverHeight(ref, onCoverChange)

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && store.getState().editingId === null) onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [store, onClose])

  return (
    <div ref={ref} className="toolbar-panel formula-panel" role="dialog" aria-label="公式">
      <div className="panel-header">
        <span className="panel-heading">公式</span>
        <button type="button" className="panel-close" onClick={onClose}>
          關閉
        </button>
      </div>
      {node ? (
        <FormulaEditor key={node.id} store={store} initial={node.formula ?? ''} />
      ) : (
        <p className="formula-hint">請先選取節點</p>
      )}
    </div>
  )
}

function FormulaEditor({ store, initial }: { store: EditorStore; initial: string }) {
  const [draft, setDraft] = useState(initial)
  const apply = () => store.setFormula(draft)
  const remove = () => {
    setDraft('')
    store.setFormula('')
  }

  return (
    <div className="formula-body">
      <textarea
        className="formula-input"
        value={draft}
        placeholder="輸入 LaTeX，例如 \frac{a}{b}"
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault()
            apply()
          }
        }}
      />
      <div
        className="formula-preview"
        dangerouslySetInnerHTML={{ __html: draft.trim() ? renderFormula(draft) : '' }}
      />
      <div className="formula-actions">
        <button type="button" title="套用（Ctrl/⌘+Enter）" onClick={apply}>
          套用
        </button>
        <button type="button" disabled={!initial} onClick={remove}>
          移除
        </button>
      </div>
    </div>
  )
}
