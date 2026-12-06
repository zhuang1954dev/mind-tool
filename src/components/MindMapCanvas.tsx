import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { computeLayout } from '../core/layout'
import type { NodeBox } from '../core/layout'
import type { EditorStore } from '../store/editorStore'
import { currentFile } from '../store/editorStore'
import { useEditorState } from '../store/useEditor'
import { NodeEditor } from './NodeEditor'
import { FONT_FAMILY, fontSizeOf, lineHeightOf, measureNode } from './nodeAppearance'
import { useShortcuts } from './useShortcuts'
import './MindMap.css'

interface Viewport {
  x: number
  y: number
  scale: number
}

interface Pan {
  startX: number
  startY: number
  originX: number
  originY: number
  moved: boolean
}

const MIN_SCALE = 0.2
const MAX_SCALE = 3
const CLICK_TOLERANCE = 3

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function edgePath(parent: NodeBox, child: NodeBox): string {
  const startY = parent.y + parent.height / 2
  const endY = child.y + child.height / 2
  const startX = child.side === 'left' ? parent.x : parent.x + parent.width
  const endX = child.side === 'left' ? child.x + child.width : child.x
  const midX = (startX + endX) / 2
  return `M ${startX} ${startY} C ${midX} ${startY}, ${midX} ${endY}, ${endX} ${endY}`
}

export function MindMapCanvas({ store }: { store: EditorStore }) {
  const state = useEditorState(store)
  const file = currentFile(state)
  const boxes = useMemo(() => computeLayout(file, measureNode), [file])
  const containerRef = useRef<HTMLDivElement>(null)
  const panRef = useRef<Pan | null>(null)
  const [viewport, setViewport] = useState<Viewport>({ x: 0, y: 0, scale: 1 })
  const [panning, setPanning] = useState(false)
  const { selectedId, editingId } = state

  useShortcuts(store, boxes)

  const center = useCallback(() => {
    const el = containerRef.current
    if (!el) return
    setViewport((v) => ({ ...v, x: el.clientWidth / 2, y: el.clientHeight / 2 }))
  }, [])

  useLayoutEffect(center, [center])

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const rect = el.getBoundingClientRect()
      const mx = e.clientX - rect.left
      const my = e.clientY - rect.top
      setViewport((v) => {
        const scale = clamp(v.scale * Math.exp(-e.deltaY * 0.0015), MIN_SCALE, MAX_SCALE)
        const k = scale / v.scale
        return { scale, x: mx - (mx - v.x) * k, y: my - (my - v.y) * k }
      })
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    if ((e.target as Element).closest('.mind-node, .mind-toggle, .mind-editor, .mind-controls')) return
    e.currentTarget.setPointerCapture(e.pointerId)
    panRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      originX: viewport.x,
      originY: viewport.y,
      moved: false,
    }
    setPanning(true)
  }

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const pan = panRef.current
    if (!pan) return
    const dx = e.clientX - pan.startX
    const dy = e.clientY - pan.startY
    if (Math.abs(dx) + Math.abs(dy) > CLICK_TOLERANCE) pan.moved = true
    setViewport((v) => ({
      ...v,
      x: pan.originX + dx,
      y: pan.originY + dy,
    }))
  }

  const onPointerUp = () => {
    if (panRef.current && !panRef.current.moved) store.select(null)
    panRef.current = null
    setPanning(false)
  }

  return (
    <div
      ref={containerRef}
      className={`mind-canvas${panning ? ' is-panning' : ''}`}
      style={{ fontFamily: FONT_FAMILY }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <div
        className="mind-layer"
        style={{ transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.scale})` }}
      >
        <svg className="mind-edges">
          {Object.entries(boxes).map(([id, box]) => {
            const parentId = file.nodes[id].parentId
            return parentId ? <path key={id} d={edgePath(boxes[parentId], box)} /> : null
          })}
        </svg>
        {Object.entries(boxes).map(([id, box]) => {
          const node = file.nodes[id]
          const fontSize = fontSizeOf(node)
          const collapsible = box.side !== 'root' && node.children.length > 0
          return [
            <div
              key={id}
              className={`mind-node${box.side === 'root' ? ' is-root' : ''}${
                id === selectedId ? ' is-selected' : ''
              }`}
              style={{
                left: box.x,
                top: box.y,
                width: box.width,
                height: box.height,
                fontSize,
                lineHeight: `${lineHeightOf(fontSize)}px`,
              }}
              onClick={() => store.select(id)}
              onDoubleClick={() => store.startEditing(id)}
            >
              {id === editingId ? '' : node.text}
            </div>,
            collapsible && (
              <button
                key={`${id}-toggle`}
                type="button"
                className={`mind-toggle${node.collapsed ? ' is-collapsed' : ''}${
                  id === selectedId ? ' is-active' : ''
                }`}
                style={{
                  left: box.side === 'left' ? box.x : box.x + box.width,
                  top: box.y + box.height / 2,
                }}
                title={node.collapsed ? '展開' : '收合'}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => store.setCollapsed(id, !node.collapsed)}
              >
                {node.collapsed ? node.children.length : '−'}
              </button>
            ),
          ]
        })}
        {editingId && boxes[editingId] && (
          <NodeEditor
            key={editingId}
            node={file.nodes[editingId]}
            box={boxes[editingId]}
            store={store}
          />
        )}
      </div>
      <div className="mind-controls">
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={center}>
          置中
        </button>
        <span>{Math.round(viewport.scale * 100)}%</span>
      </div>
    </div>
  )
}
