import { describe, expect, it, vi } from 'vitest'
import { commitEditing, registerEditor } from './editorBridge'

describe('editorBridge', () => {
  it('commitEditing 確認目前註冊的編輯器；取消註冊後不再呼叫', () => {
    const editor = { commit: vi.fn() }
    const unregister = registerEditor(editor)
    commitEditing()
    expect(editor.commit).toHaveBeenCalledTimes(1)
    unregister()
    commitEditing()
    expect(editor.commit).toHaveBeenCalledTimes(1)
  })

  it('舊編輯器取消註冊不影響新編輯器', () => {
    const first = { commit: vi.fn() }
    const second = { commit: vi.fn() }
    const unregisterFirst = registerEditor(first)
    const unregisterSecond = registerEditor(second)
    unregisterFirst()
    commitEditing()
    expect(second.commit).toHaveBeenCalledTimes(1)
    expect(first.commit).not.toHaveBeenCalled()
    unregisterSecond()
  })
})
