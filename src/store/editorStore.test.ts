import { describe, expect, it, vi } from 'vitest'
import { addChild, createFile } from '../core/operations'
import { createEditorStore, currentFile } from './editorStore'

function setup() {
  let file = createFile('主題')
  const root = file.rootId
  let r = addChild(file, root)
  file = r.file
  const a = r.nodeId!
  r = addChild(file, root)
  file = r.file
  const b = r.nodeId!
  r = addChild(file, a)
  file = r.file
  const a1 = r.nodeId!
  const store = createEditorStore(file)
  return { store, root, a, b, a1 }
}

const file = (store: ReturnType<typeof setup>['store']) => currentFile(store.getState())

describe('editorStore', () => {
  it('初始選取根節點', () => {
    const { store, root } = setup()
    expect(store.getState().selectedId).toBe(root)
    expect(store.getState().editingId).toBeNull()
  })

  it('狀態改變時通知訂閱者，取消訂閱後不再通知', () => {
    const { store, a } = setup()
    const listener = vi.fn()
    const unsubscribe = store.subscribe(listener)
    store.select(a)
    expect(listener).toHaveBeenCalledTimes(1)
    unsubscribe()
    store.select(null)
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('addChild 新增子節點並選取、進入編輯', () => {
    const { store, a, a1 } = setup()
    store.select(a)
    store.addChild()
    const children = file(store).nodes[a].children
    expect(children).toHaveLength(2)
    expect(children[0]).toBe(a1)
    expect(store.getState().selectedId).toBe(children[1])
    expect(store.getState().editingId).toBe(children[1])
  })

  it('addChild 會展開收合的節點', () => {
    const { store, a } = setup()
    store.setCollapsed(a, true)
    store.select(a)
    store.addChild()
    expect(file(store).nodes[a].collapsed).toBe(false)
  })

  it('addSibling 新增同層節點；根節點不動作', () => {
    const { store, root, a, b } = setup()
    store.addSibling()
    expect(file(store).nodes[root].children).toEqual([a, b])
    store.select(a)
    store.addSibling()
    const children = file(store).nodes[root].children
    expect(children).toHaveLength(3)
    expect(children[1]).toBe(store.getState().selectedId)
  })

  it('deleteSelected 刪除後選取下一個、上一個，最後是父節點', () => {
    const { store, root, a, b, a1 } = setup()
    store.select(a)
    store.deleteSelected()
    expect(store.getState().selectedId).toBe(b)
    store.select(a1)
    store.undo()
    store.select(b)
    store.deleteSelected()
    expect(store.getState().selectedId).toBe(a)
    store.deleteSelected()
    expect(store.getState().selectedId).toBe(root)
  })

  it('不能刪除根節點', () => {
    const { store, root } = setup()
    store.select(root)
    const before = store.getState()
    store.deleteSelected()
    expect(store.getState()).toBe(before)
  })

  it('updateText 修改文字並結束編輯；文字相同只結束編輯', () => {
    const { store, a } = setup()
    store.startEditing(a)
    store.updateText(a, '新文字')
    expect(file(store).nodes[a].text).toBe('新文字')
    expect(store.getState().editingId).toBeNull()
    const historyBefore = store.getState().history
    store.startEditing(a)
    store.updateText(a, '新文字')
    expect(store.getState().history).toBe(historyBefore)
    expect(store.getState().editingId).toBeNull()
  })

  it('moveNode 改變父節點', () => {
    const { store, root, a, b } = setup()
    store.moveNode(b, a, 0)
    expect(file(store).nodes[a].children[0]).toBe(b)
    expect(file(store).nodes[root].children).toEqual([a])
  })

  it('moveNode 移到收合的節點底下時一起展開，一步復原', () => {
    const { store, root, a, b } = setup()
    store.setCollapsed(a, true)
    store.moveNode(b, a, 1)
    expect(file(store).nodes[a].collapsed).toBe(false)
    expect(file(store).nodes[a].children[1]).toBe(b)
    store.undo()
    expect(file(store).nodes[a].collapsed).toBe(true)
    expect(file(store).nodes[root].children).toEqual([a, b])
  })

  it('moveNode 不合法時不展開也不新增紀錄', () => {
    const { store, a, a1 } = setup()
    store.setCollapsed(a1, true)
    const before = store.getState().history
    store.moveNode(a, a1, 0)
    expect(store.getState().history).toBe(before)
  })

  it('收合後選取的節點被隱藏時改選收合的節點', () => {
    const { store, a, a1 } = setup()
    store.select(a1)
    store.setCollapsed(a, true)
    expect(store.getState().selectedId).toBe(a)
  })

  it('所有編輯操作都能復原與重做', () => {
    const { store, a, b } = setup()
    const original = file(store)
    store.select(a)
    store.addChild()
    store.updateText(store.getState().selectedId!, 'x')
    store.moveNode(b, a, 0)
    store.setCollapsed(a, true)
    store.select(b)
    store.deleteSelected()
    const last = file(store)
    for (let i = 0; i < 5; i++) store.undo()
    expect(file(store)).toBe(original)
    for (let i = 0; i < 5; i++) store.redo()
    expect(file(store)).toBe(last)
  })

  it('復原後選取的節點不存在時改選根節點', () => {
    const { store, root } = setup()
    store.addChild()
    store.undo()
    expect(store.getState().selectedId).toBe(root)
    expect(store.getState().editingId).toBeNull()
  })

  it('沒有選取時新增與刪除不動作', () => {
    const { store } = setup()
    store.select(null)
    const before = store.getState()
    store.addChild()
    store.addSibling()
    store.deleteSelected()
    expect(store.getState()).toBe(before)
  })

  it('loadFile 開啟另一個檔案並重設復原紀錄與選取', () => {
    const { store, a } = setup()
    store.select(a)
    store.addChild()
    const other = createFile('另一個')
    store.loadFile(other)
    expect(file(store)).toBe(other)
    expect(store.getState().selectedId).toBe(other.rootId)
    expect(store.getState().editingId).toBeNull()
    store.undo()
    expect(file(store)).toBe(other)
  })

  it('setTitle 修改標題但不新增復原紀錄，復原後標題保持', () => {
    const { store, a } = setup()
    store.select(a)
    store.addChild()
    store.setTitle('新標題')
    expect(file(store).title).toBe('新標題')
    store.undo()
    expect(file(store).title).toBe('新標題')
    expect(store.getState().history.past).toHaveLength(0)
  })

  it('setLayout 切換版面，可以復原；相同版面不新增紀錄', () => {
    const { store } = setup()
    store.setLayout('mindmap')
    expect(store.getState().history.past).toHaveLength(0)
    store.setLayout('logic')
    expect(file(store).layout).toBe('logic')
    store.undo()
    expect(file(store).layout).toBe('mindmap')
  })

  it('setStyle 套用到選取節點，可以復原；無選取時不動作', () => {
    const { store, a } = setup()
    store.select(null)
    store.setStyle({ color: '#e53e3e' })
    expect(store.getState().history.past).toHaveLength(0)
    store.select(a)
    store.setStyle({ color: '#e53e3e' })
    expect(file(store).nodes[a].style.color).toBe('#e53e3e')
    store.undo()
    expect(file(store).nodes[a].style.color).toBeUndefined()
  })

  it('setFormula 設定選取節點的公式，可以復原；無選取時不動作', () => {
    const { store, a } = setup()
    store.select(null)
    store.setFormula('x^2')
    expect(store.getState().history.past).toHaveLength(0)
    store.select(a)
    store.setFormula('x^2')
    expect(file(store).nodes[a].formula).toBe('x^2')
    store.setFormula('')
    expect(file(store).nodes[a].formula).toBeUndefined()
    store.undo()
    expect(file(store).nodes[a].formula).toBe('x^2')
  })

  it('setImage 設定與移除圖片，可以復原', () => {
    const { store, a } = setup()
    const image = { assetId: 'img1', width: 200, height: 100 }
    store.setImage(a, image)
    expect(file(store).nodes[a].image).toEqual(image)
    store.setImage(a, undefined)
    expect(file(store).nodes[a].image).toBeUndefined()
    store.undo()
    expect(file(store).nodes[a].image).toEqual(image)
  })

  it('addImageChild 新增只有圖片的子節點並選取，一步復原', () => {
    const { store, a } = setup()
    const image = { assetId: 'img1', width: 200, height: 100 }
    store.setCollapsed(a, true)
    const before = file(store).nodes[a].children.length
    store.addImageChild(a, image)
    const children = file(store).nodes[a].children
    const child = file(store).nodes[children[children.length - 1]]
    expect(children).toHaveLength(before + 1)
    expect(child.image).toEqual(image)
    expect(child.text).toBe('')
    expect(file(store).nodes[a].collapsed).toBe(false)
    expect(store.getState().selectedId).toBe(child.id)
    expect(store.getState().editingId).toBeNull()
    store.undo()
    expect(file(store).nodes[a].children).toHaveLength(before)
    expect(file(store).nodes[a].collapsed).toBe(true)
  })
})
