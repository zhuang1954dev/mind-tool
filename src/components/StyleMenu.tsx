import { useEffect, useState } from 'react'
import type { NodeShape, NodeStyle } from '../core/model'
import type { EditorStore } from '../store/editorStore'
import { currentFile } from '../store/editorStore'
import { useEditorState } from '../store/useEditor'
import { commitEditing } from './commitEditing'
import './StyleMenu.css'

const BACKGROUNDS = ['#ffffff', '#fed7d7', '#feebc8', '#fefcbf', '#c6f6d5', '#bee3f8', '#e9d8fd', '#2d3748']
const COLORS = ['#1a202c', '#e53e3e', '#dd6b20', '#b7791f', '#38a169', '#3182ce', '#805ad5', '#ffffff']
const FONT_SIZES = [12, 14, 16, 20, 24]
const SHAPES: [NodeShape, string][] = [
  ['rounded', '圓角矩形'],
  ['rect', '矩形'],
  ['ellipse', '橢圓'],
  ['underline', '底線'],
]

export function StyleMenu({ store }: { store: EditorStore }) {
  const state = useEditorState(store)
  const [open, setOpen] = useState(false)
  const node = state.selectedId ? currentFile(state).nodes[state.selectedId] : undefined
  const style: NodeStyle = node?.style ?? {}
  const shape = style.shape ?? 'rounded'

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && store.getState().editingId === null) setOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, store])

  const apply = (patch: Partial<NodeStyle>) => {
    commitEditing()
    store.setStyle(patch)
  }

  const option = (key: string, label: string, active: boolean, patch: Partial<NodeStyle>, swatch?: string) => (
    <button
      key={key}
      type="button"
      title={label}
      aria-pressed={active}
      className={`style-option${active ? ' is-active' : ''}${swatch ? ' style-swatch' : ''}`}
      style={swatch ? { background: swatch } : undefined}
      disabled={!node}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => apply(patch)}
    >
      {swatch ? '' : label}
    </button>
  )

  return (
    <div className="toolbar-group style-menu">
      <button
        type="button"
        title="節點樣式"
        aria-expanded={open}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          commitEditing()
          setOpen(!open)
        }}
      >
        樣式
      </button>
      {open && (
        <div className="style-panel" role="dialog" aria-label="節點樣式">
          {!node && <p className="style-hint">請先選取節點</p>}
          <div className="style-row">
            <span className="style-label">背景色</span>
            {option('bg-default', '預設', style.background === undefined, { background: undefined })}
            {BACKGROUNDS.map((c) => option(`bg-${c}`, c, style.background === c, { background: c }, c))}
          </div>
          <div className="style-row">
            <span className="style-label">文字色</span>
            {option('color-default', '預設', style.color === undefined, { color: undefined })}
            {COLORS.map((c) => option(`color-${c}`, c, style.color === c, { color: c }, c))}
          </div>
          <div className="style-row">
            <span className="style-label">字體大小</span>
            {option('size-default', '預設', style.fontSize === undefined, { fontSize: undefined })}
            {FONT_SIZES.map((s) => option(`size-${s}`, String(s), style.fontSize === s, { fontSize: s }))}
          </div>
          <div className="style-row">
            <span className="style-label">形狀</span>
            {SHAPES.map(([value, label]) => option(`shape-${value}`, label, shape === value, { shape: value }))}
          </div>
        </div>
      )}
    </div>
  )
}
