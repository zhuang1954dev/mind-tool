import type { EditorState } from './editorStore'
import { canSetAllCollapsed } from '../core/operations'
import { currentCanvas } from './editorStore'
import { canRedo, canUndo } from './history'

export interface AvailableActions {
  addChild: boolean
  addSibling: boolean
  delete: boolean
  addRelation: boolean
  connecting: boolean
  moveUp: boolean
  moveDown: boolean
  toggleCollapse: boolean
  collapsed: boolean
  expandAll: boolean
  collapseAll: boolean
  undo: boolean
  redo: boolean
}

export function getAvailableActions(state: EditorState): AvailableActions {
  const file = currentCanvas(state)
  const node = state.selectedId ? file.nodes[state.selectedId] : undefined
  const nonRoot = node !== undefined && node.parentId !== null
  const siblings = nonRoot ? file.nodes[node.parentId!].children : []
  const index = nonRoot ? siblings.indexOf(node.id) : -1
  return {
    addChild: node !== undefined,
    addSibling: nonRoot,
    delete: nonRoot || state.selectedRelationId !== null,
    addRelation: node !== undefined && Object.keys(file.nodes).length > 1,
    connecting: state.connecting,
    moveUp: index > 0,
    moveDown: index >= 0 && index < siblings.length - 1,
    toggleCollapse: nonRoot && node.children.length > 0,
    collapsed: node?.collapsed ?? false,
    expandAll: canSetAllCollapsed(file, false),
    collapseAll: canSetAllCollapsed(file, true),
    undo: canUndo(state.history),
    redo: canRedo(state.history),
  }
}
