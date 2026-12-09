import { describe, expect, it, vi } from 'vitest'
import { commitEditing, indentEditing, openLinkEditing, registerEditor } from './editorBridge'

describe('editorBridge', () => {
  it('commitEditing 確認目前註冊的編輯器；取消註冊後不再呼叫', () => {
    const editor = { commit: vi.fn(), indent: vi.fn(), openLink: vi.fn() }
    const unregister = registerEditor(editor)
    commitEditing()
    expect(editor.commit).toHaveBeenCalledTimes(1)
    unregister()
    commitEditing()
    expect(editor.commit).toHaveBeenCalledTimes(1)
  })

  it('舊編輯器取消註冊不影響新編輯器', () => {
    const first = { commit: vi.fn(), indent: vi.fn(), openLink: vi.fn() }
    const second = { commit: vi.fn(), indent: vi.fn(), openLink: vi.fn() }
    const unregisterFirst = registerEditor(first)
    const unregisterSecond = registerEditor(second)
    unregisterFirst()
    commitEditing()
    expect(second.commit).toHaveBeenCalledTimes(1)
    expect(first.commit).not.toHaveBeenCalled()
    unregisterSecond()
  })

  it('indentEditing 交給目前註冊的編輯器；取消註冊後不再呼叫', () => {
    const editor = { commit: vi.fn(), indent: vi.fn(), openLink: vi.fn() }
    const unregister = registerEditor(editor)
    indentEditing('outdent')
    expect(editor.indent).toHaveBeenCalledWith('outdent')
    unregister()
    indentEditing('indent')
    expect(editor.indent).toHaveBeenCalledTimes(1)
    expect(editor.commit).not.toHaveBeenCalled()
  })

  it('openLinkEditing 交給目前註冊的編輯器；取消註冊後不再呼叫', () => {
    const editor = { commit: vi.fn(), indent: vi.fn(), openLink: vi.fn() }
    const unregister = registerEditor(editor)
    openLinkEditing()
    expect(editor.openLink).toHaveBeenCalledTimes(1)
    unregister()
    openLinkEditing()
    expect(editor.openLink).toHaveBeenCalledTimes(1)
    expect(editor.commit).not.toHaveBeenCalled()
  })
})
