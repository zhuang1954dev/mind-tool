import { useEffect, useRef, useState } from 'react'
import type { ImageSegment } from '../core/model'
import type { EditorStore } from '../store/editorStore'
import type { FileSession } from '../store/fileSession'
import { useEditorState } from '../store/useEditor'
import { imageFromClipboard, storeImage } from './imageFile'
import { useCoverHeight } from './useCoverHeight'
import { SidePanel } from './SidePanel'
import { panelButton } from './ui'
import type { PanelContent } from './panelContent'
import { panelContentOf, panelHint } from './panelContent'

const MIN_WIDTH = 40
const MAX_WIDTH = 600

interface Props {
  store: EditorStore
  session: FileSession
  /** 備註面板開著時修改備註中的圖片 */
  noteOpen: boolean
  onClose: () => void
  onCoverChange: (height: number) => void
}

export function ImagePanel({ store, session, noteOpen, onClose, onCoverChange }: Props) {
  const ref = useRef<HTMLElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const state = useEditorState(store)
  const target = panelContentOf(store, state, noteOpen)
  const active = state.editingId === null && target !== null
  const targetRef = useRef(target)
  useEffect(() => {
    targetRef.current = target
  })
  const [status, setStatus] = useState<string | null>(null)
  useCoverHeight(ref, onCoverChange)

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && store.getState().editingId === null) onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [store, onClose])

  useEffect(() => {
    if (!active) return
    const append = async (blob: Blob) => {
      setStatus('處理中…')
      try {
        const image = await storeImage(session.saveImage, blob)
        const current = targetRef.current
        if (current) current.save([...current.content, image])
        setStatus(null)
      } catch {
        setStatus('無法讀取這張圖片')
      }
    }
    const onPaste = (e: ClipboardEvent) => {
      // 在備註中貼上時插入到游標位置，由備註編輯器處理
      if (e.target instanceof Element && e.target.closest('.mind-note-editor')) return
      const file = imageFromClipboard(e.clipboardData)
      if (!file) return
      e.preventDefault()
      e.stopImmediatePropagation()
      void append(file)
    }
    const onPick = () => {
      const file = fileInput.current?.files?.[0]
      if (file) void append(file)
      if (fileInput.current) fileInput.current.value = ''
    }
    const input = fileInput.current
    window.addEventListener('paste', onPaste, true)
    input?.addEventListener('change', onPick)
    return () => {
      window.removeEventListener('paste', onPaste, true)
      input?.removeEventListener('change', onPick)
    }
  }, [active, session])

  const hint = panelHint(state, target, noteOpen, '編輯中請直接貼上圖片')

  return (
    <SidePanel ref={ref} title="圖片" onClose={onClose}>
      {hint || !target ? (
        <p className="m-0 px-4 py-3 text-12 text-subtle">{hint}</p>
      ) : (
        <div className="flex flex-col gap-2 px-4 py-3">
          <input ref={fileInput} type="file" accept="image/*" hidden />
          <div className="flex items-stretch gap-1.5">
            <button type="button" className={panelButton} onClick={() => fileInput.current?.click()}>
              選擇圖片
            </button>
            <div
              className="flex-1 rounded-sm border border-dashed border-faint px-2 py-1 text-12 leading-5 text-subtle caret-transparent outline-none select-text focus:border-accent mobile:flex mobile:min-h-10 mobile:items-center mobile:text-14"
              contentEditable
              suppressContentEditableWarning
              inputMode="none"
              onBeforeInput={(e) => e.preventDefault()}
            >
              <span className="mobile:hidden">按 Ctrl/⌘+V 貼上圖片</span>
              <span className="hidden mobile:inline">長按此處貼上圖片</span>
            </div>
          </div>
          {status && <p className="m-0 p-0 text-12 text-subtle">{status}</p>}
          {target.content.map((segment, index) =>
            segment.type === 'image' ? (
              <ImageRow
                key={`${target.key}:${index}:${segment.assetId}:${segment.width}`}
                target={target}
                index={index}
                image={segment}
                number={target.content.slice(0, index + 1).filter((s) => s.type === 'image').length}
              />
            ) : null,
          )}
        </div>
      )}
    </SidePanel>
  )
}

interface RowProps {
  target: PanelContent
  index: number
  image: ImageSegment
  number: number
}

function ImageRow({ target, index, image, number }: RowProps) {
  const [width, setWidth] = useState(image.width)
  const replace = (next: ImageSegment | null) => {
    const content = [...target.content]
    if (next) content[index] = next
    else content.splice(index, 1)
    target.save(content)
  }
  const commit = () => {
    if (width === image.width) return
    replace({ ...image, width, height: Math.round((image.height * width) / image.width) })
  }

  return (
    <div className="flex items-end gap-2">
      <label className="flex flex-1 flex-col gap-1 text-12 text-muted">
        <span>
          圖片 {number}：寬度 {width}px
        </span>
        <input
          type="range"
          className="w-full mobile:h-8"
          min={MIN_WIDTH}
          max={MAX_WIDTH}
          value={width}
          onChange={(e) => setWidth(Number(e.target.value))}
          onPointerUp={commit}
          onKeyUp={commit}
          onBlur={commit}
        />
      </label>
      <button type="button" className={panelButton} onClick={() => replace(null)}>
        刪除
      </button>
    </div>
  )
}
