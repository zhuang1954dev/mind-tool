import { describe, expect, it } from 'vitest'
import { addChild, createFile, deleteNode } from './operations'
import { addRelation, deleteRelation, relationsOf, removeDanglingRelations, updateRelation } from './relations'

function setup() {
  let canvas = createFile('根').canvases[0]
  const root = canvas.rootId
  let r = addChild(canvas, root)
  canvas = r.canvas
  const a = r.nodeId!
  r = addChild(canvas, a)
  canvas = r.canvas
  const a1 = r.nodeId!
  r = addChild(canvas, root)
  canvas = r.canvas
  const b = r.nodeId!
  return { canvas, root, a, a1, b }
}

describe('relations', () => {
  it('建立關聯線：記錄兩端，沒有標籤與樣式', () => {
    const { canvas, a, b } = setup()
    const { canvas: next, relationId } = addRelation(canvas, a, b, 10)
    expect(relationsOf(next)[relationId!]).toMatchObject({ sourceId: a, targetId: b, label: '', style: {}, updatedAt: 10 })
    expect(next.updatedAt).toBe(10)
  })

  it('兩端相同或節點不存在時不建立', () => {
    const { canvas, a } = setup()
    expect(addRelation(canvas, a, a).relationId).toBeNull()
    expect(addRelation(canvas, a, 'missing').relationId).toBeNull()
  })

  it('同一對節點可以有多條線', () => {
    const { canvas, a, b } = setup()
    const first = addRelation(canvas, a, b)
    const second = addRelation(first.canvas, a, b)
    expect(Object.keys(relationsOf(second.canvas))).toHaveLength(2)
  })

  it('刪除關聯線', () => {
    const { canvas, a, b } = setup()
    const { canvas: next, relationId } = addRelation(canvas, a, b)
    expect(relationsOf(deleteRelation(next, relationId!))).toEqual({})
    expect(deleteRelation(next, 'missing')).toBe(next)
  })

  it('刪除節點時，連到它或它子孫節點的線一起刪除，其他線保留', () => {
    const { canvas, root, a, a1, b } = setup()
    let next = addRelation(canvas, a1, b).canvas
    next = addRelation(next, b, root).canvas
    next = deleteNode(next, a)
    const left = Object.values(relationsOf(next))
    expect(left).toHaveLength(1)
    expect(left[0]).toMatchObject({ sourceId: b, targetId: root })
  })

  it('removeDanglingRelations：沒有懸空的線時不變', () => {
    const { canvas, a, b } = setup()
    const next = addRelation(canvas, a, b).canvas
    expect(removeDanglingRelations(next)).toBe(next)
  })

  it('updateRelation：更新欄位，undefined 移除欄位，沒有變化時不變', () => {
    const { canvas, a, b } = setup()
    const { canvas: next, relationId } = addRelation(canvas, a, b, 1)
    const labeled = updateRelation(next, relationId!, { label: '依據', labelPosition: 0.3 }, 5)
    expect(relationsOf(labeled)[relationId!]).toMatchObject({ label: '依據', labelPosition: 0.3, updatedAt: 5 })
    const reset = updateRelation(labeled, relationId!, { labelPosition: undefined }, 6)
    expect(relationsOf(reset)[relationId!].labelPosition).toBeUndefined()
    expect(updateRelation(reset, relationId!, { label: '依據' })).toBe(reset)
  })
})
