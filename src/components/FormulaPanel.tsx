import { useEffect, useRef, useState } from 'react'
import type { EditorStore } from '../store/editorStore'
import { currentCanvas } from '../store/editorStore'
import { useEditorState } from '../store/useEditor'
import { renderFormula } from './formula'
import { useCoverHeight } from './useCoverHeight'
import { panelButton, panelClose, panelHeader, panelHeading, toolbarPanel } from './ui'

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
    <div ref={ref} className={`${toolbarPanel} w-90 mobile:w-auto`} role="dialog" aria-label="公式">
      <div className={`hidden mobile:flex ${panelHeader}`}>
        <span className={panelHeading}>公式</span>
        <button type="button" className={panelClose} onClick={onClose}>
          關閉
        </button>
      </div>
      {hint ? (
        <p className="m-0 px-3 py-2.5 text-12 text-subtle">{hint}</p>
      ) : (
        <div className="flex flex-col gap-2 px-3 py-2.5">
          <textarea
            className="box-border min-h-16 w-full resize-y rounded-sm border border-line px-2 py-1.5 font-mono text-14 mobile:text-16"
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
            className="max-h-40 min-h-8 overflow-auto rounded-sm border border-dashed border-line-soft p-1 [&_.katex-display]:m-0"
            dangerouslySetInnerHTML={{ __html: latex ? renderFormula(latex) : '' }} />
          <div className="flex justify-end gap-1.5">
            <button type="button" className={`${panelButton} mobile:flex-1`} title="加在節點最後（Ctrl/⌘+Enter）" disabled={!latex} onClick={apply}>
              加入
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
