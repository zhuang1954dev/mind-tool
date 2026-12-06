import { useEffect, useRef, useState } from 'react'
import type { EditorStore } from '../store/editorStore'
import { currentFile } from '../store/editorStore'
import { useEditorState } from '../store/useEditor'
import type { FormulaEdit } from './editorBridge'
import { activeEditor } from './editorBridge'
import { renderFormula } from './formula'
import { useCoverHeight } from './useCoverHeight'
import './FormulaPanel.css'

interface Props {
  store: EditorStore
  /** 修改既有公式；null 為插入新公式 */
  edit: FormulaEdit | null
  onClose: () => void
  onCoverChange: (height: number) => void
}

export function FormulaPanel({ store, edit, onClose, onCoverChange }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const state = useEditorState(store)
  const node = state.selectedId ? currentFile(state).nodes[state.selectedId] : undefined
  const usable = edit !== null || state.editingId !== null || node !== undefined
  const [draft, setDraft] = useState(edit?.latex ?? '')
  useCoverHeight(ref, onCoverChange)

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && store.getState().editingId === null) onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [store, onClose])

  const apply = () => {
    const latex = draft.trim()
    if (edit) edit.apply(latex)
    else if (latex) {
      const editor = activeEditor()
      if (editor) editor.insertFormula(latex)
      else if (node) store.updateContent(node.id, [...node.content, { type: 'formula', latex }])
    }
    onClose()
  }

  const remove = () => {
    edit?.apply('')
    onClose()
  }

  return (
    <div
      ref={ref}
      className="toolbar-panel formula-panel"
      role="dialog"
      aria-label="公式"
      data-keep-editing
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault()
          e.stopPropagation()
          onClose()
        } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
          e.preventDefault()
          apply()
        }
      }}
    >
      <div className="panel-header">
        <span className="panel-heading">公式</span>
        <button type="button" className="panel-close" onClick={onClose}>
          關閉
        </button>
      </div>
      {usable ? (
        <div className="formula-body">
          <textarea
            className="formula-input"
            value={draft}
            placeholder="輸入 LaTeX，例如 \frac{a}{b}"
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            autoFocus
            onChange={(e) => setDraft(e.target.value)}
          />
          <div
            className="formula-preview"
            dangerouslySetInnerHTML={{ __html: draft.trim() ? renderFormula(draft) : '' }}
          />
          <div className="formula-actions">
            {edit && (
              <button type="button" onClick={remove}>
                刪除
              </button>
            )}
            <button type="button" title="Ctrl/⌘+Enter" disabled={!edit && !draft.trim()} onClick={apply}>
              {edit ? '套用' : '插入'}
            </button>
          </div>
        </div>
      ) : (
        <p className="formula-hint">請先選取節點</p>
      )}
    </div>
  )
}
