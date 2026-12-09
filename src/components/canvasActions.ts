import type { Canvas } from '../core/model'
import type { EditorStore } from '../store/editorStore'
import { commitEditing } from './editorBridge'

/** 畫布分頁與手機面板共用：先結束編輯再操作 */
export function switchCanvas(store: EditorStore, canvasId: string) {
  commitEditing()
  store.switchCanvas(canvasId)
}

export function addCanvas(store: EditorStore) {
  commitEditing()
  store.addCanvas()
}

export function renameCanvas(store: EditorStore, canvas: Canvas) {
  commitEditing()
  const title = window.prompt('畫布名稱', canvas.title)?.trim()
  if (title) store.renameCanvas(canvas.id, title)
}

export function deleteCanvas(store: EditorStore, canvas: Canvas) {
  commitEditing()
  if (window.confirm(`刪除畫布「${canvas.title}」？可以按「復原」救回。`)) store.deleteCanvas(canvas.id)
}
