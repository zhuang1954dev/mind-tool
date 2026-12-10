import { useEffect, useRef } from 'react'
import type { NodeShape, NodeStyle } from '../core/model'
import type { EditorStore } from '../store/editorStore'
import { currentCanvas } from '../store/editorStore'
import { useEditorState } from '../store/useEditor'
import { commitEditing } from './editorBridge'
import { useCoverHeight } from './useCoverHeight'
import { panelClose, panelHeader, panelHeading, toolbarButtonBase, toolbarPanel } from './ui'

const BACKGROUNDS = ['#ffffff', '#fed7d7', '#feebc8', '#fefcbf', '#c6f6d5', '#bee3f8', '#e9d8fd', '#2d3748']
const COLORS = ['#1a202c', '#e53e3e', '#dd6b20', '#b7791f', '#38a169', '#3182ce', '#805ad5', '#ffffff']
const FONT_SIZES = [12, 14, 16, 20, 24]
const SHAPES: [NodeShape, string][] = [
  ['rounded', '圓角矩形'],
  ['rect', '矩形'],
  ['ellipse', '橢圓'],
  ['underline', '底線'],
]

interface Props {
  store: EditorStore
  onClose: () => void
  /** 手機底部面板蓋住畫布的高度 */
  onCoverChange: (height: number) => void
}

export function StylePanel({ store, onClose, onCoverChange }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const state = useEditorState(store)
  const node = state.selectedId ? currentCanvas(state).nodes[state.selectedId] : undefined
  const style: NodeStyle = node?.style ?? {}
  const shape = style.shape ?? 'rounded'

  useCoverHeight(ref, onCoverChange)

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
      className={`${toolbarButtonBase} text-13 mobile:min-h-9 mobile:min-w-0 mobile:px-1 mobile:py-0 mobile:text-13 ${
        swatch
          ? 'h-6 w-6 p-0 hover:enabled:brightness-95 disabled:opacity-40 mobile:h-9 mobile:w-auto mobile:flex-1'
          : 'px-2.5 py-1 mobile:flex-[1_0_auto] mobile:whitespace-nowrap'
      } aria-pressed:ring-1 aria-pressed:ring-accent`}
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
    <div ref={ref} className={`${toolbarPanel} w-max mobile:w-auto`} role="dialog" aria-label="節點樣式">
      <div className={`hidden mobile:flex ${panelHeader}`}>
        <span className={panelHeading}>樣式</span>
        <button type="button" className={panelClose} onClick={onClose}>
          關閉
        </button>
      </div>
      <div className="flex flex-col gap-1 px-3 py-2.5">
        {!node && <p className="m-0 mb-1 text-12 text-subtle">請先選取節點</p>}
        <div className="text-12 text-muted">背景色</div>
        <div className="mb-1 flex items-center gap-1">
          {option('bg-default', '預設', style.background === undefined, { background: undefined })}
          {BACKGROUNDS.map((c) => option(`bg-${c}`, c, style.background === c, { background: c }, c))}
        </div>
        <div className="text-12 text-muted">文字色</div>
        <div className="mb-1 flex items-center gap-1">
          {option('color-default', '預設', style.color === undefined, { color: undefined })}
          {COLORS.map((c) => option(`color-${c}`, c, style.color === c, { color: c }, c))}
        </div>
        <div className="text-12 text-muted">字體大小</div>
        <div className="mb-1 flex items-center gap-1">
          {option('size-default', '預設', style.fontSize === undefined, { fontSize: undefined })}
          {FONT_SIZES.map((s) => option(`size-${s}`, String(s), style.fontSize === s, { fontSize: s }))}
        </div>
        <div className="text-12 text-muted">形狀</div>
        <div className="mb-1 flex items-center gap-1">
          {SHAPES.map(([value, label]) => option(`shape-${value}`, label, shape === value, { shape: value }))}
        </div>
      </div>
    </div>
  )
}
