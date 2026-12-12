import { useEffect, useRef, useState } from 'react'
import type { EditorStore } from '../store/editorStore'
import { comboFromEvent, matchAction } from '../core/shortcuts'
import { useEditorState } from '../store/useEditor'
import { renderFormula } from './formula'
import { useCoverHeight } from './useCoverHeight'
import { useShortcutKeys, withKey } from './shortcutKeys'
import { SidePanel } from './SidePanel'
import { panelButton } from './ui'
import { panelContentOf, panelHint } from './panelContent'

interface Props {
  store: EditorStore
  /** 備註面板開著時加在備註最後 */
  noteOpen: boolean
  onClose: () => void
  onCoverChange: (height: number) => void
}

export function FormulaPanel({ store, noteOpen, onClose, onCoverChange }: Props) {
  const ref = useRef<HTMLElement>(null)
  const state = useEditorState(store)
  const shortcuts = useShortcutKeys()
  const target = panelContentOf(store, state, noteOpen)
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
    if (!target || !latex) return
    target.save([...target.content, { type: 'formula', latex }])
    setDraft('')
  }

  const hint = panelHint(state, target, noteOpen, '編輯中請直接貼上公式（$...$）')

  return (
    <SidePanel ref={ref} title="公式" onClose={onClose}>
      {hint ? (
        <p className="m-0 px-4 py-3 text-12 text-subtle">{hint}</p>
      ) : (
        <div className="flex flex-col gap-2 px-4 py-3">
          <textarea
            className="box-border min-h-16 w-full resize-y rounded-sm border border-line px-2 py-1.5 font-mono text-14 mobile:text-16"
            value={draft}
            placeholder="輸入 LaTeX，例如 \frac{a}{b}"
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (matchAction(shortcuts, 'formula', comboFromEvent(e.nativeEvent)) === 'addFormula') {
                e.preventDefault()
                apply()
              }
            }}
          />
          <div
            className="max-h-40 min-h-8 overflow-auto rounded-sm border border-dashed border-line-soft p-1 [&_.katex-display]:m-0"
            dangerouslySetInnerHTML={{ __html: latex ? renderFormula(latex) : '' }} />
          <div className="flex justify-end gap-1.5">
            <button type="button" className={`${panelButton} mobile:flex-1`} title={withKey(noteOpen ? '加在備註最後' : '加在節點最後', shortcuts, 'addFormula')} disabled={!latex} onClick={apply}>
              加入
            </button>
          </div>
        </div>
      )}
    </SidePanel>
  )
}
