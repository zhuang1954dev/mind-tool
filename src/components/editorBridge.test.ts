import { describe, expect, it, vi } from 'vitest'
import type { ActiveEditor } from './editorBridge'
import { activeEditor, commitEditing, editFormula, onEditFormula, registerEditor } from './editorBridge'

const fakeEditor = (): ActiveEditor => ({ commit: vi.fn(), insertFormula: vi.fn(), resume: vi.fn() })

describe('editorBridge', () => {
  it('commitEditing 確認目前註冊的編輯器；取消註冊後不再呼叫', () => {
    const editor = fakeEditor()
    const unregister = registerEditor(editor)
    expect(activeEditor()).toBe(editor)
    commitEditing()
    expect(editor.commit).toHaveBeenCalledTimes(1)
    unregister()
    expect(activeEditor()).toBeNull()
    commitEditing()
    expect(editor.commit).toHaveBeenCalledTimes(1)
  })

  it('舊編輯器取消註冊不影響新編輯器', () => {
    const first = fakeEditor()
    const second = fakeEditor()
    const unregisterFirst = registerEditor(first)
    const unregisterSecond = registerEditor(second)
    unregisterFirst()
    expect(activeEditor()).toBe(second)
    unregisterSecond()
  })

  it('editFormula 通知監聽者；取消監聽後不再通知', () => {
    const listener = vi.fn()
    const off = onEditFormula(listener)
    const edit = { latex: 'x', apply: vi.fn() }
    editFormula(edit)
    expect(listener).toHaveBeenCalledWith(edit)
    off()
    editFormula(edit)
    expect(listener).toHaveBeenCalledTimes(1)
  })
})
