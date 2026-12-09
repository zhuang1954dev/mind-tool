import { useEffect, useRef, useState } from 'react'
import type { EditorStore } from '../store/editorStore'
import { currentCanvas } from '../store/editorStore'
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
  const node = state.selectedId ? currentCanvas(state).nodes[state.selectedId] : undefined
  const [draft, setDraft] = useState('')
  useCoverHeight(ref, onCoverChange)

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && store.getState().editingId === null) onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [store, onClose])

  const latex = draft.trim()
  const apply = () => {
    if (!node || !latex) return
    store.updateContent(node.id, [...node.content, { type: 'formula', latex }])
    setDraft('')
  }

  const hint = state.editingId !== null ? '編輯中請直接貼上公式（$...$）' : !node ? '請先選取節點' : null

  return (
    <div ref={ref} className="toolbar-panel formula-panel" role="dialog" aria-label="公式">
      <div className="panel-header">
        <span className="panel-heading">公式</span>
        <button type="button" className="panel-close" onClick={onClose}>
          關閉
        </button>
      </div>
      {hint ? (
        <p className="formula-hint">{hint}</p>
      ) : (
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
          <div className="formula-preview" dangerouslySetInnerHTML={{ __html: latex ? renderFormula(latex) : '' }} />
          <div className="formula-actions">
            <button type="button" title="加在節點最後（Ctrl/⌘+Enter）" disabled={!latex} onClick={apply}>
              加入
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
