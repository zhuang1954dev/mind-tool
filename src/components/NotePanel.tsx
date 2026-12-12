import { useEffect, useRef } from 'react'
import { plainText } from '../core/content'
import type { Segment } from '../core/model'
import { noteOf } from '../core/note'
import { relationsOf } from '../core/relations'
import type { EditorStore } from '../store/editorStore'
import { currentCanvas } from '../store/editorStore'
import type { FileSession } from '../store/fileSession'
import { useEditorState } from '../store/useEditor'
import { NoteEditor } from './NoteEditor'
import { noteTargetOf } from './panelContent'
import { SidePanel } from './SidePanel'

interface Props {
  store: EditorStore
  session: FileSession
  onClose: () => void
}

const EMPTY: Segment[] = []

/** 備註面板：跟著選取切換到該節點或關聯線的備註；桌面在右側欄上半部，手機全螢幕 */
export function NotePanel({ store, session, onClose }: Props) {
  const ref = useRef<HTMLElement>(null)
  const state = useEditorState(store)
  const canvas = currentCanvas(state)
  const target = noteTargetOf(state)
  const note = (target && noteOf(canvas, target)) ?? EMPTY
  const canvasId = canvas.id
  const kind = target?.kind
  const id = target?.id

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && store.getState().editingId === null) onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [store, onClose])

  const save = (content: Segment[]) => {
    if (kind && id) store.setNote({ kind, id }, content, canvasId)
  }

  const subject = !target
    ? null
    : target.kind === 'node'
      ? `節點：${plainText(canvas.nodes[target.id]?.content ?? []) || '（空白）'}`
      : `關聯線：${relationsOf(canvas)[target.id]?.label || '（沒有標籤）'}`

  return (
    <SidePanel ref={ref} title="備註" onClose={onClose} fullScreenOnMobile>
      {!target ? (
        <p className="m-0 px-4 py-3 text-12 text-subtle">請先選取節點或關聯線</p>
      ) : (
        <div className="flex h-full flex-col">
          <p className="m-0 flex-none truncate px-4 pt-2 text-12 text-subtle">{subject}</p>
          <div className="min-h-0 flex-1">
            <NoteEditor
              key={`${canvasId}:${target.kind}:${target.id}`}
              note={note}
              store={store}
              loadImage={session.loadImage}
              saveImage={session.saveImage}
              onSave={save}
              onEscape={onClose}
            />
          </div>
        </div>
      )}
    </SidePanel>
  )
}
