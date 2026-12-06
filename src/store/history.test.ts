import { describe, expect, it } from 'vitest'
import { HISTORY_LIMIT, canRedo, canUndo, commit, createHistory, redo, undo } from './history'

describe('history', () => {
  it('初始狀態不能復原或重做', () => {
    const h = createHistory('a')
    expect(h.present).toBe('a')
    expect(canUndo(h)).toBe(false)
    expect(canRedo(h)).toBe(false)
  })

  it('commit 後可以復原，復原後可以重做', () => {
    let h = commit(createHistory('a'), 'b')
    expect(h.present).toBe('b')
    h = undo(h)
    expect(h.present).toBe('a')
    expect(canRedo(h)).toBe(true)
    h = redo(h)
    expect(h.present).toBe('b')
    expect(canRedo(h)).toBe(false)
  })

  it('多步復原與重做依序進行', () => {
    let h = commit(commit(commit(createHistory('a'), 'b'), 'c'), 'd')
    h = undo(undo(h))
    expect(h.present).toBe('b')
    h = redo(h)
    expect(h.present).toBe('c')
  })

  it('復原後再 commit 會清除重做紀錄', () => {
    let h = commit(commit(createHistory('a'), 'b'), 'c')
    h = commit(undo(h), 'x')
    expect(h.present).toBe('x')
    expect(canRedo(h)).toBe(false)
    expect(undo(h).present).toBe('b')
  })

  it('commit 相同物件時不新增紀錄', () => {
    const h = createHistory('a')
    expect(commit(h, 'a')).toBe(h)
  })

  it('沒有紀錄時復原與重做回傳原歷程', () => {
    const h = createHistory('a')
    expect(undo(h)).toBe(h)
    expect(redo(h)).toBe(h)
  })

  it(`最多保留 ${HISTORY_LIMIT} 步`, () => {
    let h = createHistory(0)
    for (let i = 1; i <= HISTORY_LIMIT + 5; i++) h = commit(h, i)
    expect(h.past).toHaveLength(HISTORY_LIMIT)
    expect(h.past[0]).toBe(5)
  })
})
