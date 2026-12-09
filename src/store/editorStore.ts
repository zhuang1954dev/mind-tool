import type { ClipNode } from '../core/clipboardTree'
import { insertTrees } from '../core/clipboardTree'
import { replaceTree } from '../core/replaceTree'
import type { Layout, MindFile, NodeStyle, Segment } from '../core/model'
import * as ops from '../core/operations'
import type { History } from './history'
import * as history from './history'

export interface EditorState {
  history: History<MindFile>
  selectedId: string | null
  editingId: string | null
}

export interface EditorStore {
  getState(): EditorState
  subscribe(listener: () => void): () => void
  select(id: string | null): void
  startEditing(id: string): void
  stopEditing(): void
  addChild(): void
  addSibling(): void
  deleteSelected(): void
  /** 貼上分支為 parentId 的子節點並選取第一個 */
  pasteChildren(parentId: string, trees: ClipNode[]): void
  /** 以新的節點樹取代整個檔案（一步復原） */
  replaceTree(root: ClipNode): void
  updateContent(id: string, content: Segment[]): void
  moveNode(id: string, parentId: string, index: number): void
  setCollapsed(id: string, collapsed: boolean): void
  /** 全部收合（保留根節點與第一層）或全部展開 */
  setAllCollapsed(collapsed: boolean): void
  setLayout(layout: Layout): void
  /** 套用樣式到選取節點 */
  setStyle(patch: Partial<NodeStyle>): void
  undo(): void
  redo(): void
  /** 開啟另一個檔案：重設復原紀錄與選取 */
  loadFile(file: MindFile): void
  /** 套用其他裝置的修改：重設復原紀錄，保留仍存在的選取 */
  applyRemote(file: MindFile): void
  /** 修改目前檔案標題，不納入復原紀錄 */
  setTitle(title: string): void
}

export function currentFile(state: EditorState): MindFile {
  return state.history.present
}

function isVisible(file: MindFile, id: string): boolean {
  let parentId = file.nodes[id]?.parentId
  while (parentId) {
    const parent = file.nodes[parentId]
    if (parent.collapsed) return false
    parentId = parent.parentId
  }
  return id in file.nodes
}

function firstLevelAncestor(file: MindFile, id: string): string {
  let current = id
  let parentId = file.nodes[current].parentId
  while (parentId !== null && file.nodes[parentId].parentId !== null) {
    current = parentId
    parentId = file.nodes[current].parentId
  }
  return current
}

function nextSelectionAfterDelete(file: MindFile, id: string): string {
  const parentId = file.nodes[id].parentId!
  const siblings = file.nodes[parentId].children
  const index = siblings.indexOf(id)
  return siblings[index + 1] ?? siblings[index - 1] ?? parentId
}

export function createEditorStore(file: MindFile): EditorStore {
  let state: EditorState = {
    history: history.createHistory(file),
    selectedId: file.rootId,
    editingId: null,
  }
  const listeners = new Set<() => void>()

  const setState = (next: EditorState) => {
    if (next === state) return
    state = next
    listeners.forEach((listener) => listener())
  }

  const apply = (next: MindFile, selectedId = state.selectedId, editingId: string | null = null) => {
    setState({ history: history.commit(state.history, next), selectedId, editingId })
  }

  const stopEditing = () => {
    if (state.editingId === null) return
    setState({ ...state, editingId: null })
  }

  const moveInHistory = (h: History<MindFile>) => {
    if (h === state.history) return
    const file = h.present
    const selectedId =
      state.selectedId && isVisible(file, state.selectedId) ? state.selectedId : file.rootId
    setState({ history: h, selectedId, editingId: null })
  }

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    select(id) {
      if (id === state.selectedId && state.editingId === null) return
      setState({ ...state, selectedId: id, editingId: null })
    },
    startEditing(id) {
      setState({ ...state, selectedId: id, editingId: id })
    },
    stopEditing,
    addChild() {
      const { selectedId } = state
      if (!selectedId) return
      const file = currentFile(state)
      const expanded = ops.setCollapsed(file, selectedId, false)
      const { file: next, nodeId } = ops.addChild(expanded, selectedId)
      if (nodeId) apply(next, nodeId, nodeId)
    },
    addSibling() {
      const { selectedId } = state
      if (!selectedId) return
      const { file: next, nodeId } = ops.addSibling(currentFile(state), selectedId)
      if (nodeId) apply(next, nodeId, nodeId)
    },
    deleteSelected() {
      const { selectedId } = state
      const file = currentFile(state)
      if (!selectedId || selectedId === file.rootId) return
      const nextSelected = nextSelectionAfterDelete(file, selectedId)
      apply(ops.deleteNode(file, selectedId), nextSelected)
    },
    pasteChildren(parentId, trees) {
      const { file: next, ids } = insertTrees(currentFile(state), parentId, trees)
      if (ids.length > 0) apply(next, ids[0])
    },
    replaceTree(root) {
      const file = currentFile(state)
      const next = replaceTree(file, root)
      if (next === file) return
      apply(next, state.selectedId && next.nodes[state.selectedId] ? state.selectedId : next.rootId)
    },
    updateContent(id, content) {
      const next = ops.updateContent(currentFile(state), id, content)
      if (next === currentFile(state)) {
        stopEditing()
        return
      }
      apply(next)
    },
    moveNode(id, parentId, index) {
      const expanded = ops.setCollapsed(currentFile(state), parentId, false)
      const next = ops.moveNode(expanded, id, parentId, index)
      if (next !== expanded) apply(next)
    },
    setCollapsed(id, collapsed) {
      const next = ops.setCollapsed(currentFile(state), id, collapsed)
      if (next === currentFile(state)) return
      const selectedId =
        state.selectedId && isVisible(next, state.selectedId) ? state.selectedId : id
      apply(next, selectedId)
    },
    setAllCollapsed(collapsed) {
      const next = ops.setAllCollapsed(currentFile(state), collapsed)
      if (next === currentFile(state)) return
      const { selectedId } = state
      apply(next, selectedId && !isVisible(next, selectedId) ? firstLevelAncestor(next, selectedId) : selectedId)
    },
    setLayout(layout) {
      const next = ops.setLayout(currentFile(state), layout)
      if (next !== currentFile(state)) apply(next)
    },
    setStyle(patch) {
      const { selectedId } = state
      if (!selectedId) return
      const next = ops.setStyle(currentFile(state), selectedId, patch)
      if (next !== currentFile(state)) apply(next)
    },
    undo() {
      moveInHistory(history.undo(state.history))
    },
    redo() {
      moveInHistory(history.redo(state.history))
    },
    loadFile(next) {
      setState({ history: history.createHistory(next), selectedId: next.rootId, editingId: null })
    },
    applyRemote(next) {
      const selectedId = state.selectedId && next.nodes[state.selectedId] ? state.selectedId : next.rootId
      setState({ history: history.createHistory(next), selectedId, editingId: null })
    },
    setTitle(title) {
      const present = ops.renameFile(state.history.present, title)
      if (present === state.history.present) return
      const retitle = (f: MindFile) => ({ ...f, title })
      setState({
        ...state,
        history: {
          past: state.history.past.map(retitle),
          present,
          future: state.history.future.map(retitle),
        },
      })
    },
  }
}
