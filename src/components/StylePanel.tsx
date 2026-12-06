import { useEffect, useLayoutEffect, useRef } from 'react'
import type { NodeShape, NodeStyle } from '../core/model'
import type { EditorStore } from '../store/editorStore'
import { currentFile } from '../store/editorStore'
import { useEditorState } from '../store/useEditor'
import { commitEditing } from './commitEditing'
import './StylePanel.css'

const BACKGROUNDS = ['#ffffff', '#fed7d7', '#feebc8', '#fefcbf', '#c6f6d5', '#bee3f8', '#e9d8fd', '#2d3748']
const COLORS = ['#1a202c', '#e53e3e', '#dd6b20', '#b7791f', '#38a169', '#3182ce', '#805ad5', '#ffffff']
const FONT_SIZES = [12, 14, 16, 20, 24]
const SHAPES: [NodeShape, string][] = [
  ['rounded', '圓角矩形'],
  ['rect', '矩形'],
  ['ellipse', '橢圓'],
  ['underline', '底線'],
]

const MOBILE_QUERY = '(max-width: 640px)'

interface Props {
  store: EditorStore
  onClose: () => void
  /** 手機底部面板蓋住畫布的高度 */
  onCoverChange: (height: number) => void
}

export function StylePanel({ store, onClose, onCoverChange }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const state = useEditorState(store)
  const node = state.selectedId ? currentFile(state).nodes[state.selectedId] : undefined
  const style: NodeStyle = node?.style ?? {}
  const shape = style.shape ?? 'rounded'

  useLayoutEffect(() => {
    const el = ref.current
    if (!el || !window.matchMedia(MOBILE_QUERY).matches) return
    const observer = new ResizeObserver(() => onCoverChange(el.offsetHeight))
    observer.observe(el)
    return () => {
      observer.disconnect()
      onCoverChange(0)
    }
  }, [onCoverChange])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && store.getState().editingId === null) onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [store, onClose])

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
      onClick={() => {
        commitEditing()
        store.setStyle(patch)
      }}
    >
      {swatch ? '' : label}
    </button>
  )

  return (
    <div ref={ref} className="toolbar-panel style-panel" role="dialog" aria-label="節點樣式">
      <div className="panel-header">
        <span className="panel-heading">樣式</span>
        <button type="button" className="panel-close" onClick={onClose}>
          關閉
        </button>
      </div>
      <div className="style-body">
        {!node && <p className="style-hint">請先選取節點</p>}
        <div className="style-label">背景色</div>
        <div className="style-row">
          {option('bg-default', '預設', style.background === undefined, { background: undefined })}
          {BACKGROUNDS.map((c) => option(`bg-${c}`, c, style.background === c, { background: c }, c))}
        </div>
        <div className="style-label">文字色</div>
        <div className="style-row">
          {option('color-default', '預設', style.color === undefined, { color: undefined })}
          {COLORS.map((c) => option(`color-${c}`, c, style.color === c, { color: c }, c))}
        </div>
        <div className="style-label">字體大小</div>
        <div className="style-row">
          {option('size-default', '預設', style.fontSize === undefined, { fontSize: undefined })}
          {FONT_SIZES.map((s) => option(`size-${s}`, String(s), style.fontSize === s, { fontSize: s }))}
        </div>
        <div className="style-label">形狀</div>
        <div className="style-row">
          {SHAPES.map(([value, label]) => option(`shape-${value}`, label, shape === value, { shape: value }))}
        </div>
      </div>
    </div>
  )
}
