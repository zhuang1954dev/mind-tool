import { IDBFactory } from 'fake-indexeddb'
import { describe, expect, it } from 'vitest'
import type { MindFile } from '../core/model'
import { addCanvas, addChild, createFile, replaceCanvas, setCollapsed } from '../core/operations'
import { createIndexedDbStorage } from '../storage/indexedDbStorage'
import type { LastSession } from '../storage/storage'
import { createEditorStore, currentFile } from './editorStore'
import { createFileSession } from './fileSession'
import { CENTERED_VIEW } from './lastSessionRecorder'
import { planRestore, restoreLastSession } from './restoreSession'

/** 兩個畫布，第二個畫布的根節點下有 子 → 孫 */
function sampleFile(): { file: MindFile; canvasId: string; childId: string; grandchildId: string } {
  const { file: withCanvas, canvasId } = addCanvas(createFile('主題', 1), '中心主題', 1)
  const canvas = withCanvas.canvases[1]
  const { canvas: c1, nodeId: childId } = addChild(canvas, canvas.rootId, 1)
  const { canvas: c2, nodeId: grandchildId } = addChild(c1, childId!, 1)
  return { file: replaceCanvas(withCanvas, c2), canvasId, childId: childId!, grandchildId: grandchildId! }
}

const last = (file: MindFile, patch: Partial<LastSession>): LastSession => ({
  fileId: file.id,
  canvasId: file.canvases[0].id,
  selectedId: null,
  center: { x: 30, y: -40 },
  scale: 1.5,
  ...patch,
})

describe('planRestore', () => {
  it('畫布與節點都在：還原畫布、節點與畫面位置', () => {
    const { file, canvasId, grandchildId } = sampleFile()
    expect(planRestore(file, last(file, { canvasId, selectedId: grandchildId }))).toEqual({
      canvasId,
      selectedId: grandchildId,
      view: { center: { x: 30, y: -40 }, scale: 1.5 },
    })
  })

  it('畫布已刪除：開第一個畫布、選中心主題、畫面置中，不提示', () => {
    const { file } = sampleFile()
    const [first] = file.canvases
    expect(planRestore(file, last(file, { canvasId: 'gone', selectedId: 'x' }))).toEqual({
      canvasId: first.id,
      selectedId: first.rootId,
      view: CENTERED_VIEW,
    })
  })

  it('節點已刪除：選中心主題並提示已刪除', () => {
    const { file, canvasId } = sampleFile()
    const plan = planRestore(file, last(file, { canvasId, selectedId: 'gone' }))
    expect(plan).toMatchObject({ canvasId, selectedId: file.canvases[1].rootId, notice: 'node-deleted' })
  })

  it('節點被收合隱藏：選中心主題並提示已收合', () => {
    const { file, canvasId, childId, grandchildId } = sampleFile()
    const collapsed = replaceCanvas(file, setCollapsed(file.canvases[1], childId, true, 2))
    const plan = planRestore(collapsed, last(collapsed, { canvasId, selectedId: grandchildId }))
    expect(plan).toMatchObject({ canvasId, selectedId: file.canvases[1].rootId, notice: 'node-collapsed' })
  })

  it('收合的節點本身仍可見，照常還原', () => {
    const { file, canvasId, childId } = sampleFile()
    const collapsed = replaceCanvas(file, setCollapsed(file.canvases[1], childId, true, 2))
    const plan = planRestore(collapsed, last(collapsed, { canvasId, selectedId: childId }))
    expect(plan.selectedId).toBe(childId)
    expect(plan.notice).toBeUndefined()
  })
})

function setup() {
  const storage = createIndexedDbStorage(new IDBFactory(), 'test')
  const store = createEditorStore(createFile('暫存'))
  const session = createFileSession(store, storage)
  return { storage, store, session }
}

describe('restoreLastSession', () => {
  it('沒有紀錄時回傳 null，不開檔', async () => {
    const { storage, store, session } = setup()
    expect(await restoreLastSession(store, session, storage)).toBeNull()
    expect(session.openFileId()).toBe('')
  })

  it('紀錄的檔案已不存在時回傳 null，不開檔', async () => {
    const { storage, store, session } = setup()
    const { file } = sampleFile()
    await storage.saveLastSession(last(file, {}))
    expect(await restoreLastSession(store, session, storage)).toBeNull()
    expect(session.openFileId()).toBe('')
  })

  it('開啟上次的檔案、畫布與選取節點，回傳畫面位置與提示', async () => {
    const { storage, store, session } = setup()
    const { file, canvasId, grandchildId } = sampleFile()
    await storage.saveFile(file)
    await storage.saveLastSession(last(file, { canvasId, selectedId: grandchildId }))
    expect(await restoreLastSession(store, session, storage)).toEqual({
      view: { center: { x: 30, y: -40 }, scale: 1.5 },
      notice: undefined,
    })
    const state = store.getState()
    expect(currentFile(state).id).toBe(file.id)
    expect(state.canvasId).toBe(canvasId)
    expect(state.selectedId).toBe(grandchildId)
  })

  it('節點已刪除時開到該畫布並回傳提示', async () => {
    const { storage, store, session } = setup()
    const { file, canvasId } = sampleFile()
    await storage.saveFile(file)
    await storage.saveLastSession(last(file, { canvasId, selectedId: 'gone' }))
    const restored = await restoreLastSession(store, session, storage)
    expect(restored?.notice).toBe('node-deleted')
    expect(store.getState().selectedId).toBe(file.canvases[1].rootId)
  })
})
