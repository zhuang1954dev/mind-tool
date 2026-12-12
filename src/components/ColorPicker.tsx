import type { MouseEvent } from 'react'
import { useEffect, useRef, useState } from 'react'
import type { ColorParts } from '../core/color'
import { formatColor, parseColor } from '../core/color'
import { toolbarButtonBase } from './ui'

interface Props {
  /** 目前的顏色；undefined 為預設 */
  value: string | undefined
  /** 預設色 */
  presets: readonly string[]
  /** 「自訂」第一次打開、目前為預設時的起始顏色 */
  fallback: string
  disabled: boolean
  /** 調整中即時預覽，不算修改 */
  onPreview: (color: string) => void
  /** 選定顏色（undefined 為還原預設），算一步 */
  onChange: (color: string | undefined) => void
}

const ALPHA_STEP = 5

const swatchClass = `${toolbarButtonBase} h-6 w-6 p-0 text-13 hover:enabled:brightness-95 disabled:opacity-40 aria-pressed:ring-1 aria-pressed:ring-accent mobile:h-9 mobile:min-h-9 mobile:w-auto mobile:min-w-0 mobile:flex-1 mobile:px-1 mobile:py-0`
const textClass = `${toolbarButtonBase} px-2.5 py-1 text-13 aria-pressed:ring-1 aria-pressed:ring-accent mobile:min-h-9 mobile:min-w-0 mobile:flex-[1_0_auto] mobile:px-1 mobile:py-0 mobile:whitespace-nowrap`

/** 預設、預設色與「自訂」（瀏覽器選色器＋透明度滑桿） */
export function ColorPicker({ value, presets, fallback, disabled, onPreview, onChange }: Props) {
  const isCustom = value !== undefined && !presets.includes(value)
  const [open, setOpen] = useState(isCustom)
  const parts = (value && parseColor(value)) || parseColor(fallback)!
  /** 拖曳中尚未選定的顏色；選定後清除，改顯示 value */
  const [draft, setDraft] = useState<ColorParts | null>(null)
  const shown = draft ?? parts
  const colorRef = useRef<HTMLInputElement>(null)
  const alphaRef = useRef<HTMLInputElement>(null)
  const latest = useRef<ColorParts | null>(null)

  // React 的 onChange 是 input 事件（拖曳中持續觸發）；原生 change 才是放開或關閉選色器時
  useEffect(() => {
    const commit = () => {
      if (latest.current) onChange(formatColor(latest.current))
      latest.current = null
      setDraft(null)
    }
    const inputs = [colorRef.current, alphaRef.current]
    inputs.forEach((el) => el?.addEventListener('change', commit))
    return () => inputs.forEach((el) => el?.removeEventListener('change', commit))
  }, [open, onChange])

  const preview = (next: ColorParts) => {
    latest.current = next
    setDraft(next)
    onPreview(formatColor(next))
  }

  const keepFocus = (e: MouseEvent) => e.preventDefault()

  return (
    <>
      <div className="mb-1 flex flex-wrap items-center gap-1">
        <button
          type="button"
          title="預設"
          aria-pressed={value === undefined}
          className={textClass}
          disabled={disabled}
          onMouseDown={keepFocus}
          onClick={() => onChange(undefined)}
        >
          預設
        </button>
        {presets.map((c) => (
          <button
            key={c}
            type="button"
            title={c}
            aria-pressed={value === c}
            className={swatchClass}
            style={{ background: c }}
            disabled={disabled}
            onMouseDown={keepFocus}
            onClick={() => onChange(c)}
          />
        ))}
        <button
          type="button"
          title="自訂"
          aria-pressed={isCustom}
          aria-expanded={open}
          className={textClass}
          disabled={disabled}
          onMouseDown={keepFocus}
          onClick={() => setOpen(!open)}
        >
          自訂
        </button>
      </div>
      {open && (
        <div className="mb-2 flex items-center gap-2 text-12 text-muted">
          <input
            ref={colorRef}
            type="color"
            aria-label="自訂顏色"
            className="h-7 w-10 flex-none cursor-pointer border-none bg-transparent p-0 disabled:opacity-40 mobile:h-9"
            value={shown.hex}
            disabled={disabled}
            onChange={(e) => preview({ ...shown, hex: e.target.value })}
          />
          <label className="flex min-w-0 flex-1 items-center gap-2">
            透明度
            <input
              ref={alphaRef}
              type="range"
              min={0}
              max={100}
              step={ALPHA_STEP}
              className="min-w-0 flex-1 accent-accent"
              value={Math.round(shown.alpha * 100)}
              disabled={disabled}
              onChange={(e) => preview({ ...shown, alpha: Number(e.target.value) / 100 })}
            />
            <span className="w-9 text-right tabular-nums">{Math.round(shown.alpha * 100)}%</span>
          </label>
        </div>
      )}
    </>
  )
}
