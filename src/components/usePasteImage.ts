import { useCallback, useEffect } from 'react'
import type { EditorStore } from '../store/editorStore'
import type { FileSession } from '../store/fileSession'
import { imageFromClipboard, readClipboardImage, storeImage } from './imageFile'

function isTextInput(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest('input, textarea, [contenteditable="true"]') !== null
}

/** 選取節點後貼上圖片，新增為子節點；回傳手機「貼上」用的函式 */
export function usePasteImage(store: EditorStore, session: FileSession) {
  const insert = useCallback(
    async (parentId: string, blob: Blob) => {
      try {
        store.addImageChild(parentId, await storeImage(session, blob))
      } catch {
        window.alert('無法讀取這張圖片')
      }
    },
    [store, session],
  )

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const { selectedId, editingId } = store.getState()
      if (!selectedId || editingId !== null || isTextInput(e.target)) return
      const file = imageFromClipboard(e.clipboardData)
      if (!file) return
      e.preventDefault()
      void insert(selectedId, file)
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [store, insert])

  return useCallback(async () => {
    const { selectedId } = store.getState()
    if (!selectedId) {
      window.alert('請先選取節點')
      return
    }
    let blob: Blob | undefined
    try {
      blob = await readClipboardImage()
    } catch {
      window.alert('無法讀取剪貼簿，請允許瀏覽器存取剪貼簿')
      return
    }
    if (!blob) {
      window.alert('剪貼簿裡沒有圖片')
      return
    }
    await insert(selectedId, blob)
  }, [store, insert])
}
