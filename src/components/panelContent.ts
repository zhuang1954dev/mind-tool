import type { Segment } from '../core/model'
import type { NoteTarget } from '../core/note'
import { noteOf } from '../core/note'
import type { EditorState, EditorStore } from '../store/editorStore'
import { currentCanvas } from '../store/editorStore'

/** 目前選取的節點或關聯線 */
export function noteTargetOf(state: EditorState): NoteTarget | null {
  if (state.selectedRelationId) return { kind: 'relation', id: state.selectedRelationId }
  return state.selectedId ? { kind: 'node', id: state.selectedId } : null
}

/** 公式、圖片面板要修改的內容：備註面板開著時為選取項目的備註，否則為選取節點的內容 */
export interface PanelContent {
  /** 目標改變時跟著改變（例如切換節點） */
  key: string
  content: Segment[]
  save: (content: Segment[]) => void
}

export function panelContentOf(store: EditorStore, state: EditorState, noteOpen: boolean): PanelContent | null {
  const canvas = currentCanvas(state)
  if (noteOpen) {
    const target = noteTargetOf(state)
    if (!target) return null
    const canvasId = canvas.id
    return {
      key: `note:${target.kind}:${target.id}`,
      content: noteOf(canvas, target) ?? [],
      save: (content) => store.setNote(target, content, canvasId),
    }
  }
  const node = state.selectedId ? canvas.nodes[state.selectedId] : undefined
  if (!node) return null
  return { key: `node:${node.id}`, content: node.content, save: (content) => store.updateContent(node.id, content) }
}

/** 面板無法使用時的提示；可以使用時為 null */
export function panelHint(state: EditorState, target: PanelContent | null, noteOpen: boolean, editingText: string): string | null {
  if (state.editingId !== null) return editingText
  if (!target) return noteOpen ? '請先選取節點或關聯線' : '請先選取節點'
  return null
}
