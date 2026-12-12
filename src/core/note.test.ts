import { describe, expect, it } from 'vitest'
import { addChild, createFile, deleteNode } from './operations'
import { addRelation, deleteRelation, relationsOf, sanitizeRelation } from './relations'
import { noteOf, setNote } from './note'

function setup() {
  const base = createFile('主題').canvases[0]
  const r = addChild(base, base.rootId)
  const link = addRelation(r.canvas, base.rootId, r.nodeId!)
  return { canvas: link.canvas, nodeId: r.nodeId!, relationId: link.relationId! }
}

describe('setNote', () => {
  it('保存節點備註並更新節點的修改時間', () => {
    const { canvas, nodeId } = setup()
    const next = setNote(canvas, { kind: 'node', id: nodeId }, [{ type: 'text', text: '訪談 3 位' }], 500)
    expect(next.nodes[nodeId].note).toEqual([{ type: 'text', text: '訪談 3 位' }])
    expect(next.nodes[nodeId].updatedAt).toBe(500)
  })

  it('保存關聯線備註', () => {
    const { canvas, relationId } = setup()
    const next = setNote(canvas, { kind: 'relation', id: relationId }, [{ type: 'formula', latex: 'x' }], 500)
    expect(noteOf(next, { kind: 'relation', id: relationId })).toEqual([{ type: 'formula', latex: 'x' }])
    expect(relationsOf(next)[relationId].updatedAt).toBe(500)
  })

  it('內容沒有改變時回傳原畫布（合併相鄰文字後相同也算沒變）', () => {
    const { canvas, nodeId } = setup()
    const target = { kind: 'node', id: nodeId } as const
    const saved = setNote(canvas, target, [{ type: 'text', text: 'ab' }])
    expect(setNote(saved, target, [{ type: 'text', text: 'a' }, { type: 'text', text: 'b' }])).toBe(saved)
    expect(setNote(canvas, target, [])).toBe(canvas)
    expect(setNote(canvas, { kind: 'relation', id: 'missing' }, [{ type: 'text', text: 'a' }])).toBe(canvas)
  })

  it('清空內容即刪除備註欄位', () => {
    const { canvas, nodeId, relationId } = setup()
    const node = { kind: 'node', id: nodeId } as const
    const relation = { kind: 'relation', id: relationId } as const
    let next = setNote(setNote(canvas, node, [{ type: 'text', text: 'a' }]), relation, [{ type: 'text', text: 'b' }])
    next = setNote(setNote(next, node, [{ type: 'text', text: '' }]), relation, [])
    expect('note' in next.nodes[nodeId]).toBe(false)
    expect('note' in relationsOf(next)[relationId]).toBe(false)
  })

  it('備註隨節點或關聯線一起刪除', () => {
    const { canvas, nodeId, relationId } = setup()
    const next = setNote(setNote(canvas, { kind: 'node', id: nodeId }, [{ type: 'text', text: 'a' }]), { kind: 'relation', id: relationId }, [{ type: 'text', text: 'b' }])
    expect(noteOf(deleteRelation(next, relationId), { kind: 'relation', id: relationId })).toBeUndefined()
    const removed = deleteNode(next, nodeId)
    expect(removed.nodes[nodeId]).toBeUndefined()
    expect(relationsOf(removed)[relationId]).toBeUndefined()
  })

  it('整理關聯線時保留備註', () => {
    const { canvas, relationId } = setup()
    const next = setNote(canvas, { kind: 'relation', id: relationId }, [{ type: 'text', text: 'b' }])
    expect(sanitizeRelation(relationsOf(next)[relationId]).note).toEqual([{ type: 'text', text: 'b' }])
  })
})
