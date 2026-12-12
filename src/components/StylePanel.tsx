import { useCallback, useEffect, useRef } from 'react'
import type { BorderStyle, BorderWidth, NodeShape, NodeStyle } from '../core/model'
import type { EditorStore } from '../store/editorStore'
import { currentCanvas } from '../store/editorStore'
import { useEditorState } from '../store/useEditor'
import { commitEditing } from './editorBridge'
import { useCoverHeight } from './useCoverHeight'
import { ColorPicker } from './ColorPicker'
import { SidePanel } from './SidePanel'
import { toolbarButtonBase } from './ui'

const BACKGROUNDS = ['#ffffff', '#fed7d7', '#feebc8', '#fefcbf', '#c6f6d5', '#bee3f8', '#e9d8fd', '#2d3748']
const COLORS = ['#1a202c', '#e53e3e', '#dd6b20', '#b7791f', '#38a169', '#3182ce', '#805ad5', '#ffffff']
const FONT_SIZES = [12, 14, 16, 20, 24]
const BORDER_WIDTHS: [BorderWidth, string][] = [
  [0, '無'],
  [1, '1px'],
  [2, '2px'],
  [3, '3px'],
]
const BORDER_STYLES: [BorderStyle, string][] = [
  ['solid', '實線'],
  ['dashed', '虛線'],
  ['dotted', '點線'],
]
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
  const ref = useRef<HTMLElement>(null)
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

  const setStyle = useCallback(
    (patch: Partial<NodeStyle>) => {
      commitEditing()
      store.setStyle(patch)
    },
    [store],
  )

  const option = (key: string, label: string, active: boolean, patch: Partial<NodeStyle>) => (
    <button
      key={key}
      type="button"
      title={label}
      aria-pressed={active}
      className={`${toolbarButtonBase} px-2.5 py-1 text-13 aria-pressed:ring-1 aria-pressed:ring-accent mobile:min-h-9 mobile:min-w-0 mobile:flex-[1_0_auto] mobile:px-1 mobile:py-0 mobile:text-13 mobile:whitespace-nowrap`}
      disabled={!node}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => setStyle(patch)}
    >
      {label}
    </button>
  )

  return (
    <SidePanel ref={ref} title="樣式" onClose={onClose}>
      <div className="flex flex-col gap-1 px-4 py-3">
        {!node && <p className="m-0 mb-1 text-12 text-subtle">請先選取節點</p>}
        <div className="text-12 text-muted">背景色</div>
        <ColorPicker
          key={`bg-${node?.id}`}
          value={style.background}
          presets={BACKGROUNDS}
          fallback="#ffffff"
          disabled={!node}
          onPreview={(background) => store.previewStyle({ background })}
          onChange={(background) => setStyle({ background })}
        />
        <div className="text-12 text-muted">文字色</div>
        <ColorPicker
          key={`color-${node?.id}`}
          value={style.color}
          presets={COLORS}
          fallback="#1a202c"
          disabled={!node}
          onPreview={(color) => store.previewStyle({ color })}
          onChange={(color) => setStyle({ color })}
        />
        <div className="text-12 text-muted">框線色</div>
        <ColorPicker
          key={`border-${node?.id}`}
          value={style.borderColor}
          presets={COLORS}
          fallback="#a8a59c"
          disabled={!node}
          onPreview={(borderColor) => store.previewStyle({ borderColor })}
          onChange={(borderColor) => setStyle({ borderColor })}
        />
        <div className="text-12 text-muted">框線粗細</div>
        <div className="mb-1 flex flex-wrap items-center gap-1">
          {option('border-width-default', '預設', style.borderWidth === undefined, { borderWidth: undefined })}
          {BORDER_WIDTHS.map(([w, label]) => option(`border-width-${w}`, label, style.borderWidth === w, { borderWidth: w }))}
        </div>
        <div className="text-12 text-muted">框線線型</div>
        <div className="mb-1 flex flex-wrap items-center gap-1">
          {BORDER_STYLES.map(([value, label]) =>
            option(
              `border-style-${value}`,
              label,
              (style.borderStyle ?? 'solid') === value,
              { borderStyle: value === 'solid' ? undefined : value },
            ),
          )}
        </div>
        <div className="text-12 text-muted">字體大小</div>
        <div className="mb-1 flex flex-wrap items-center gap-1">
          {option('size-default', '預設', style.fontSize === undefined, { fontSize: undefined })}
          {FONT_SIZES.map((s) => option(`size-${s}`, String(s), style.fontSize === s, { fontSize: s }))}
        </div>
        <div className="text-12 text-muted">形狀</div>
        <div className="mb-1 flex flex-wrap items-center gap-1">
          {SHAPES.map(([value, label]) => option(`shape-${value}`, label, shape === value, { shape: value }))}
        </div>
      </div>
    </SidePanel>
  )
}
