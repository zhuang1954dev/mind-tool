import { useState } from 'react'
import type { FormEvent, KeyboardEvent, SyntheticEvent } from 'react'
import { createPortal } from 'react-dom'
import { plainText } from '../core/content'
import { parseInline } from '../core/inlineMarks'
import { canvasLinkUrl, normalizeUrl, parseCanvasLink } from '../core/linkSyntax'
import type { Canvas, MindNode } from '../core/model'
import './LinkDialog.css'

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
      <div className="link-backdrop" onMouseDown={(e) => e.preventDefault()} onClick={onCancel} />
      <form className="link-dialog" role="dialog" aria-label="連結" onSubmit={submit} onKeyDown={onKeyDown}>
        <div className="link-heading">{editing ? '修改連結' : '插入連結'}</div>
        <div className="link-modes" role="radiogroup" aria-label="連結類型">
          {(['url', 'canvas'] as const).map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={mode === value}
              className="link-mode"
              onClick={() => setMode(value)}
            >
              {value === 'url' ? '網址' : '畫布'}
            </button>
          ))}
        </div>
        <label className="link-field" htmlFor="link-label">
          顯示名稱
          <input
            id="link-label"
            value={label}
            autoFocus={mode === 'canvas' || initialLabel === ''}
            placeholder={mode === 'canvas' ? defaultLabel : '留空時以網址為名稱'}
            onChange={(e) => setLabel(e.target.value)}
          />
        </label>
        {mode === 'url' ? (
          <>
            <label className="link-field" htmlFor="link-url">
              網址
              <input
                id="link-url"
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
            {invalid && <p className="link-error">只接受 http://、https://、mailto: 開頭的網址</p>}
          </>
        ) : (
          <>
            <label className="link-field" htmlFor="link-canvas">
              畫布
              <select
                id="link-canvas"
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
            <div className="link-field">
              節點
              <div className="link-nodes" role="listbox" aria-label="節點">
                <button
                  type="button"
                  role="option"
                  aria-selected={nodeId === undefined}
                  className="link-node"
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
                    className="link-node"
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
        <div className="link-actions">
          {editing && (
            <button type="button" className="link-remove" onClick={onRemove}>
              移除連結
            </button>
          )}
          <button type="button" onClick={onCancel}>
            取消
          </button>
          <button type="submit" className="link-primary" disabled={!canSubmit}>
            {editing ? '更新' : '插入'}
          </button>
        </div>
      </form>
    </div>,
    document.body,
  )
}
