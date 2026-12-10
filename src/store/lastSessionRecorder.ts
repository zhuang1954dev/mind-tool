import type { ViewCenter } from '../core/viewport'
import type { LastSession, LastSessionStorage } from '../storage/storage'
import type { EditorStore } from './editorStore'
import { currentFile } from './editorStore'

const SAVE_DELAY = 500

/** 畫布置中時的畫面位置 */
export const CENTERED_VIEW: ViewCenter = { center: { x: 0, y: 0 }, scale: 1 }

export interface LastSessionRecorder {
  /** 開始記錄目前開啟的檔案、畫布、選取節點與畫面位置；回傳停止記錄的函式 */
  start(): () => void
  /** 目前畫布的畫面位置改變 */
  setView(view: ViewCenter): void
  /** 立即儲存尚未存入的紀錄 */
  flush(): Promise<void>
}

export function createLastSessionRecorder(
  store: EditorStore,
  storage: LastSessionStorage,
  { delay = SAVE_DELAY }: { delay?: number } = {},
): LastSessionRecorder {
  let view = CENTERED_VIEW
  let started = false
  let saved = ''
  let timer: ReturnType<typeof setTimeout> | undefined

  const snapshot = (): LastSession => {
    const state = store.getState()
    return {
      fileId: currentFile(state).id,
      canvasId: state.canvasId,
      selectedId: state.selectedId,
      center: view.center,
      scale: view.scale,
    }
  }

  const flush = async () => {
    clearTimeout(timer)
    timer = undefined
    if (!started) return
    const session = snapshot()
    const key = JSON.stringify(session)
    if (key === saved) return
    saved = key
    await storage.saveLastSession(session)
  }

  const schedule = () => {
    if (!started) return
    clearTimeout(timer)
    timer = setTimeout(() => void flush(), delay)
  }

  return {
    start() {
      started = true
      const unsubscribe = store.subscribe(schedule)
      schedule()
      return () => {
        unsubscribe()
        clearTimeout(timer)
        timer = undefined
        started = false
      }
    },
    setView(next) {
      view = next
      schedule()
    },
    flush,
  }
}
