import type { NoteTarget } from '../core/note'
import type { EditorState } from '../store/editorStore'

/** 目前選取的節點或關聯線 */
export function noteTargetOf(state: EditorState): NoteTarget | null {
  if (state.selectedRelationId) return { kind: 'relation', id: state.selectedRelationId }
  return state.selectedId ? { kind: 'node', id: state.selectedId } : null
}
