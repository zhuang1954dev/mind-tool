import { describe, expect, it } from 'vitest'
import { createFile } from '../core/operations'
import type { LastSession } from '../storage/storage'
import { createEditorStore, currentCanvas, currentFile } from './editorStore'
import { CENTERED_VIEW, createLastSessionRecorder } from './lastSessionRecorder'

const DELAY = 20
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

function setup() {
  const saved: LastSession[] = []
  const storage = {
    getLastSession: async () => saved.at(-1),
    saveLastSession: async (session: LastSession) => void saved.push(session),
  }
  const store = createEditorStore(createFile('主題'))
  const recorder = createLastSessionRecorder(store, storage, { delay: DELAY })
  return { saved, store, recorder }
}

describe('lastSessionRecorder', () => {
  it('start 前不記錄', async () => {
    const { saved, store, recorder } = setup()
    store.addChild()
    recorder.setView({ center: { x: 1, y: 1 }, scale: 2 })
    await wait(DELAY * 3)
    await recorder.flush()
    expect(saved).toEqual([])
  })

  it('start 後延遲記錄目前的檔案、畫布、選取節點與置中的畫面位置', async () => {
    const { saved, store, recorder } = setup()
    recorder.start()
    await wait(DELAY * 3)
    const state = store.getState()
    expect(saved).toEqual([
      {
        fileId: currentFile(state).id,
        canvasId: state.canvasId,
        selectedId: state.selectedId,
        ...CENTERED_VIEW,
      },
    ])
  })

  it('選取節點、切換畫布、畫面移動後更新紀錄；連續變更只存最後一次', async () => {
    const { saved, store, recorder } = setup()
    recorder.start()
    await recorder.flush()
    store.addChild()
    store.stopEditing()
    const childId = store.getState().selectedId
    recorder.setView({ center: { x: 10, y: 20 }, scale: 1.5 })
    await wait(DELAY * 3)
    expect(saved).toHaveLength(2)
    expect(saved[1]).toMatchObject({ selectedId: childId, center: { x: 10, y: 20 }, scale: 1.5 })
    store.addCanvas()
    await wait(DELAY * 3)
    const canvas = currentCanvas(store.getState())
    expect(saved.at(-1)).toMatchObject({ canvasId: canvas.id, selectedId: canvas.rootId })
  })

  it('內容沒有改變時不重複儲存', async () => {
    const { saved, store, recorder } = setup()
    recorder.start()
    await recorder.flush()
    store.select(store.getState().selectedId)
    recorder.setView(CENTERED_VIEW)
    await wait(DELAY * 3)
    await recorder.flush()
    expect(saved).toHaveLength(1)
  })

  it('開啟其他檔案後記錄新檔案', async () => {
    const { saved, store, recorder } = setup()
    recorder.start()
    const other = createFile('其他')
    store.loadFile(other)
    await recorder.flush()
    expect(saved.at(-1)).toMatchObject({ fileId: other.id, canvasId: other.canvases[0].id })
  })

  it('停止後不再記錄', async () => {
    const { saved, store, recorder } = setup()
    const stop = recorder.start()
    stop()
    store.addCanvas()
    await wait(DELAY * 3)
    await recorder.flush()
    expect(saved).toEqual([])
  })
})
