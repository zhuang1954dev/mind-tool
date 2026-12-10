import { useState } from 'react'
import type { FormEvent, KeyboardEvent, SyntheticEvent } from 'react'
import { createPortal } from 'react-dom'
import { plainText } from '../core/content'
import { parseInline } from '../core/inlineMarks'
import { canvasLinkUrl, normalizeUrl, parseCanvasLink } from '../core/linkSyntax'
import type { Canvas, MindNode } from '../core/model'

const fieldInput = 'min-h-9 rounded-sm border border-line px-2 py-1.5 font-inherit text-16 text-ink'
const nodeOption =
  'min-h-9 cursor-pointer overflow-hidden border-x-0 border-t-0 border-b border-solid border-b-hover bg-white px-2 py-1 text-left font-inherit text-14 text-ellipsis whitespace-nowrap text-ink aria-selected:bg-accent-soft aria-selected:font-semibold'

type Mode = 'url' | 'canvas'

interface Props {
  label: string
  url: string
  /** 游標在既有連結中：可更新或移除 */
  editing: boolean
  /** 目前檔案的畫布，供畫布連結選擇 */
  canvases: Canvas[]
  currentCanvasId: string
  onSubmit(label: string, url: string): void
  onRemove(): void
  onCancel(): void
}

/** 節點第一行的文字（去掉行內格式記號），作為列表與預設名稱 */
function nodeLabel(node: MindNode): string {
  const firstLine = plainText(node.content).split('\n')[0]
  return parseInline(firstLine).map((leaf) => leaf.text).join('').trim() || '（無文字）'
}

/** 畫布的節點依樹狀順序展開，附深度 */
function flattenNodes(canvas: Canvas): { node: MindNode; depth: number }[] {
  const result: { node: MindNode; depth: number }[] = []
  const walk = (id: string, depth: number) => {
    const node = canvas.nodes[id]
    result.push({ node, depth })
    node.children.forEach((child) => walk(child, depth + 1))
  }
  walk(canvas.rootId, 0)
  return result
}

export function LinkDialog({
  label: initialLabel,
  url: initialUrl,
  editing,
  canvases,
  currentCanvasId,
  onSubmit,
  onRemove,
  onCancel,
}: Props) {
  const initialTarget = parseCanvasLink(initialUrl)
  const initialCanvas = canvases.find((canvas) => canvas.id === initialTarget?.canvasId)
  const [mode, setMode] = useState<Mode>(initialTarget ? 'canvas' : 'url')
  const [label, setLabel] = useState(initialLabel)
  const [url, setUrl] = useState(initialTarget ? '' : initialUrl)
  const [canvasId, setCanvasId] = useState(initialCanvas?.id ?? currentCanvasId)
  const [nodeId, setNodeId] = useState<string | undefined>(
    initialCanvas && initialTarget?.nodeId && initialCanvas.nodes[initialTarget.nodeId] ? initialTarget.nodeId : undefined,
  )

  const normalized = normalizeUrl(url)
  const invalid = mode === 'url' && url.trim() !== '' && normalized === null
  const canvas = canvases.find((c) => c.id === canvasId) ?? canvases[0]
  const defaultLabel = mode === 'canvas' ? (nodeId ? nodeLabel(canvas.nodes[nodeId]) : canvas.title) : ''
  const canSubmit = mode === 'canvas' || normalized !== null

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (mode === 'canvas') onSubmit(label.trim() || defaultLabel, canvasLinkUrl({ canvasId: canvas.id, nodeId }))
    else if (normalized) onSubmit(label, normalized)
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return
    e.preventDefault()
    e.stopPropagation()
    onCancel()
  }

  // Portal 內的 React 事件仍會冒泡到畫布，在這裡攔下
  const stop = (e: SyntheticEvent) => e.stopPropagation()

  return createPortal(
    <div onPointerDown={stop} onPointerMove={stop} onPointerUp={stop} onClick={stop} onDoubleClick={stop} onKeyDown={stop}>
      <div className="fixed inset-0 z-30 bg-backdrop" onMouseDown={(e) => e.preventDefault()} onClick={onCancel} />
      <form
        className="fixed top-[calc(var(--app-top,0px)_+_--spacing(3))] left-1/2 z-31 flex w-[min(--spacing(90),calc(100vw_-_--spacing(6)))] -translate-x-1/2 flex-col gap-2.5 rounded-lg border border-line bg-white p-3.5 text-ink shadow-panel"
        role="dialog" aria-label="連結" onSubmit={submit} onKeyDown={onKeyDown}>
        <div className="text-15 font-semibold">{editing ? '修改連結' : '插入連結'}</div>
        <div className="flex gap-1" role="radiogroup" aria-label="連結類型">
          {(['url', 'canvas'] as const).map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={mode === value}
              className="min-h-8 flex-1 cursor-pointer rounded-sm border border-line bg-white font-inherit text-14 text-ink aria-checked:border-accent aria-checked:bg-accent-soft aria-checked:ring-1 aria-checked:ring-accent"
              onClick={() => setMode(value)}
            >
              {value === 'url' ? '網址' : '畫布'}
            </button>
          ))}
        </div>
        <label className="flex flex-col gap-1 text-13 text-muted" htmlFor="link-label">
          顯示名稱
          <input
            id="link-label"
            className={fieldInput}
            value={label}
            autoFocus={mode === 'canvas' || initialLabel === ''}
            placeholder={mode === 'canvas' ? defaultLabel : '留空時以網址為名稱'}
            onChange={(e) => setLabel(e.target.value)}
          />
        </label>
        {mode === 'url' ? (
          <>
            <label className="flex flex-col gap-1 text-13 text-muted" htmlFor="link-url">
              網址
              <input
                id="link-url"
                className={`${fieldInput} aria-invalid:border-danger-line`}
                value={url}
                autoFocus={initialLabel !== ''}
                inputMode="url"
                autoCapitalize="off"
                autoCorrect="off"
                placeholder="https://"
                aria-invalid={invalid}
                onChange={(e) => setUrl(e.target.value)}
              />
            </label>
            {invalid && <p className="-mt-1 mr-0 mb-0 ml-0 text-13 text-danger">只接受 http://、https://、mailto: 開頭的網址</p>}
          </>
        ) : (
          <>
            <label className="flex flex-col gap-1 text-13 text-muted" htmlFor="link-canvas">
              畫布
              <select
                id="link-canvas"
                className="min-h-9 rounded-sm border border-line bg-white px-2 py-1 font-inherit text-16 text-ink"
                value={canvas.id}
                onChange={(e) => {
                  setCanvasId(e.target.value)
                  setNodeId(undefined)
                }}
              >
                {canvases.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex flex-col gap-1 text-13 text-muted">
              節點
              <div className="flex max-h-50 flex-col overflow-y-auto rounded-sm border border-line" role="listbox" aria-label="節點">
                <button
                  type="button"
                  role="option"
                  aria-selected={nodeId === undefined}
                  className={nodeOption}
                  onClick={() => setNodeId(undefined)}
                >
                  （整個畫布）
                </button>
                {flattenNodes(canvas).map(({ node, depth }) => (
                  <button
                    key={node.id}
                    type="button"
                    role="option"
                    aria-selected={nodeId === node.id}
                    className={nodeOption}
                    style={{ paddingLeft: 8 + depth * 16 }}
                    onClick={() => setNodeId(node.id)}
                  >
                    {nodeLabel(node)}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
        <div className="flex justify-end gap-1.5">
          {editing && (
            <button type="button" className="mr-auto min-h-9 cursor-pointer rounded-sm border px-3.5 py-0 font-inherit text-14 border-line bg-white text-danger" onClick={onRemove}>
              移除連結
            </button>
          )}
          <button type="button" className="min-h-9 cursor-pointer rounded-sm border px-3.5 py-0 font-inherit text-14 border-line bg-white text-ink" onClick={onCancel}>
            取消
          </button>
          <button type="submit" className="min-h-9 cursor-pointer rounded-sm border px-3.5 py-0 font-inherit text-14 border-accent bg-accent text-white disabled:cursor-default disabled:border-line disabled:bg-hover disabled:text-faint" disabled={!canSubmit}>
            {editing ? '更新' : '插入'}
          </button>
        </div>
      </form>
    </div>,
    document.body,
  )
}
