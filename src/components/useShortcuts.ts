import { useEffect, useRef } from 'react'
import type { NodeBox } from '../core/layout'
import type { Direction } from '../core/navigation'
import { findNeighbor } from '../core/navigation'
import { canSetAllCollapsed } from '../core/operations'
import type { EditorStore } from '../store/editorStore'
import { currentCanvas } from '../store/editorStore'

const ARROWS: Record<string, Direction> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
}

export function isTextInput(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest('input, textarea, [contenteditable="true"]') !== null
}

export function useShortcuts(store: EditorStore, boxes: Record<string, NodeBox>) {
  const boxesRef = useRef(boxes)

  useEffect(() => {
    boxesRef.current = boxes
  }, [boxes])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.isComposing || isTextInput(e.target)) return
      const state = store.getState()
      if (state.editingId !== null) return

      const mod = e.ctrlKey || e.metaKey
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) store.redo()
        else store.undo()
        return
      }
      if (mod && e.altKey && e.code === 'Slash') {
        e.preventDefault()
        store.setAllCollapsed(!canSetAllCollapsed(currentCanvas(state), false))
        return
      }
      if (mod && e.key === '/') {
        e.preventDefault()
        const node = state.selectedId ? currentCanvas(state).nodes[state.selectedId] : null
        if (node && node.parentId !== null && node.children.length > 0) {
          store.setCollapsed(node.id, !node.collapsed)
        }
        return
      }
      if (e.altKey && !mod && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        e.preventDefault()
        store.moveSelected(e.key === 'ArrowUp' ? -1 : 1)
        return
      }
      if (mod || e.altKey) return

      const direction = ARROWS[e.key]
      if (direction) {
        e.preventDefault()
        const file = currentCanvas(state)
        if (state.selectedId === null) {
          store.select(file.rootId)
          return
        }
        const next = findNeighbor(file, boxesRef.current, state.selectedId, direction)
        if (next) store.select(next)
        return
      }

      switch (e.key) {
        case 'Tab':
          e.preventDefault()
          store.addChild()
          break
        case 'Enter':
          e.preventDefault()
          store.addSibling()
          break
        case 'Delete':
        case 'Backspace':
          e.preventDefault()
          store.deleteSelected()
          break
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [store])
}
