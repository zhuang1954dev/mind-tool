import type { MindFile } from '../core/model'
import { findCanvas } from '../core/operations'
import type { ViewCenter } from '../core/viewport'
import type { LastSession, LastSessionStorage } from '../storage/storage'
import type { EditorStore } from './editorStore'
import { currentFile, isVisible } from './editorStore'
import type { FileSession } from './fileSession'
import { CENTERED_VIEW } from './lastSessionRecorder'

/** 上次選取的節點無法還原的原因 */
export type RestoreNotice = 'node-deleted' | 'node-collapsed'

export const RESTORE_NOTICE_TEXT: Record<RestoreNotice, string> = {
  'node-deleted': '上次選取的節點已被刪除，已改為選取中心主題。',
  'node-collapsed': '上次選取的節點已被收合，已改為選取中心主題。',
}

export interface RestorePlan {
  canvasId: string
  selectedId: string
  view: ViewCenter
  notice?: RestoreNotice
}

/** 依檔案目前的內容決定要還原的畫布、選取節點與畫面位置 */
export function planRestore(file: MindFile, last: LastSession): RestorePlan {
  const canvas = findCanvas(file, last.canvasId)
  if (!canvas) {
    const [first] = file.canvases
    return { canvasId: first.id, selectedId: first.rootId, view: CENTERED_VIEW }
  }
  const plan = { canvasId: canvas.id, selectedId: canvas.rootId, view: { center: last.center, scale: last.scale } }
  const { selectedId } = last
  if (selectedId === null) return plan
  if (!(selectedId in canvas.nodes)) return { ...plan, notice: 'node-deleted' }
  if (!isVisible(canvas, selectedId)) return { ...plan, notice: 'node-collapsed' }
  return { ...plan, selectedId }
}

export interface RestoredSession {
  view: ViewCenter
  notice?: RestoreNotice
}

/** 開啟上次的檔案並切到上次的畫布與選取節點；沒有紀錄或檔案已不存在時回傳 null */
export async function restoreLastSession(
  store: EditorStore,
  session: FileSession,
  storage: LastSessionStorage,
): Promise<RestoredSession | null> {
  const last = await storage.getLastSession()
  if (!last) return null
  const files = await session.list()
  if (!files.some((file) => file.id === last.fileId)) return null
  await session.open(last.fileId)
  if (session.openFileId() !== last.fileId) return null
  const plan = planRestore(currentFile(store.getState()), last)
  store.switchCanvas(plan.canvasId)
  store.select(plan.selectedId)
  return { view: plan.view, notice: plan.notice }
}
