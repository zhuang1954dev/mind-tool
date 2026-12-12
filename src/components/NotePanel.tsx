import { useEffect, useRef, useState } from 'react'
import type { MouseEvent } from 'react'
import { plainText } from '../core/content'
import type { Segment } from '../core/model'
import { noteOf } from '../core/note'
import { relationsOf } from '../core/relations'
import type { EditorStore } from '../store/editorStore'
import { currentCanvas } from '../store/editorStore'
import type { FileSession } from '../store/fileSession'
import { useEditorState } from '../store/useEditor'
import type { ContentPos } from './contentDom'
import { contentPosAt } from './contentDom'
import { followLink, PREVIEW_DELAY_MS } from './followLink'
import { ImagePreview } from './ImagePreview'
import { NodeContent } from './NodeContent'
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
            <NoteBody
              key={`${canvasId}:${target.kind}:${target.id}`}
              note={note}
              store={store}
              session={session}
              onSave={save}
              onClose={onClose}
            />
          </div>
        </div>
      )}
    </SidePanel>
  )
}

interface BodyProps {
  note: Segment[]
  store: EditorStore
  session: FileSession
  onSave: (content: Segment[]) => void
  onClose: () => void
}

/** 平常顯示渲染後的備註；點內容進入編輯（游標放在點的位置），點連結跳轉、點圖片預覽，連點兩下則進入編輯 */
function NoteBody({ note, store, session, onSave, onClose }: BodyProps) {
  const viewRef = useRef<HTMLDivElement>(null)
  const timerRef = useRef<number | null>(null)
  const [editing, setEditing] = useState<{ pos: ContentPos | null } | null>(null)
  const [preview, setPreview] = useState<string | null>(null)

  const cancelTimer = () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current)
    timerRef.current = null
  }
  useEffect(() => cancelTimer, [])

  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    const target = e.target as Element
    const assetId = target.closest<HTMLElement>('.mind-image')?.dataset.assetId
    const href = target.closest<HTMLElement>('.mind-link')?.dataset.href
    cancelTimer()
    if ((assetId || href) && e.detail <= 1) {
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null
        if (assetId) setPreview(assetId)
        else if (href) followLink(store, href)
      }, PREVIEW_DELAY_MS)
      return
    }
    const view = viewRef.current
    setEditing({ pos: view && note.length > 0 ? contentPosAt(view, e.clientX, e.clientY) : null })
  }

  if (editing) {
    return (
      <NoteEditor
        note={note}
        store={store}
        loadImage={session.loadImage}
        saveImage={session.saveImage}
        caretPos={editing.pos}
        onSave={onSave}
        onDone={() => setEditing(null)}
        onEscape={onClose}
      />
    )
  }
  return (
    <>
      <div
        aria-label="備註（點一下編輯）"
        className="box-border min-h-full w-full cursor-text px-4 py-3 text-left text-14 leading-6 whitespace-pre-wrap text-ink select-text mobile:text-16 [overflow-wrap:anywhere] [&_.mind-image]:cursor-zoom-in"
        onClick={onClick}
      >
        {note.length > 0 ? (
          <div ref={viewRef} className="mind-note-view">
            <NodeContent content={note} loadImage={session.loadImage} />
          </div>
        ) : (
          <span className="text-faint">輸入備註</span>
        )}
      </div>
      {preview && <ImagePreview assetId={preview} loadImage={session.loadImage} onClose={() => setPreview(null)} />}
    </>
  )
}
