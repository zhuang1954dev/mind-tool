import { describe, expect, it, vi } from 'vitest'
import {
  commitEditing,
  currentDraft,
  focusEditor,
  indentEditing,
  openLinkEditing,
  publishDraft,
  registerEditor,
  runEditingAction,
  subscribeDraft,
} from './editorBridge'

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

describe('編輯面板與節點', () => {
  it('縮排與連結作用在最後取得焦點的編輯器；結束編輯一律交給節點編輯器', () => {
    const node = { commit: vi.fn(), indent: vi.fn(), openLink: vi.fn() }
    const panel = { indent: vi.fn(), openLink: vi.fn() }
    const unregister = registerEditor(node)
    const release = focusEditor(panel)
    indentEditing('indent')
    openLinkEditing()
    commitEditing()
    expect(panel.indent).toHaveBeenCalledWith('indent')
    expect(panel.openLink).toHaveBeenCalledTimes(1)
    expect(node.indent).not.toHaveBeenCalled()
    expect(node.commit).toHaveBeenCalledTimes(1)
    release()
    indentEditing('outdent')
    expect(node.indent).toHaveBeenCalledWith('outdent')
    unregister()
  })

  it('runEditingAction 交給節點編輯器', () => {
    const node = { commit: vi.fn(), indent: vi.fn(), openLink: vi.fn(), run: vi.fn() }
    const unregister = registerEditor(node)
    runEditingAction('editAddChild')
    expect(node.run).toHaveBeenCalledWith('editAddChild')
    unregister()
  })

  it('publishDraft 通知所有訂閱者並附上來源；沒有編輯中時 currentDraft 為 null', () => {
    const source = {}
    const listener = vi.fn()
    const unsubscribe = subscribeDraft(listener)
    const unregister = registerEditor({ commit: vi.fn(), indent: vi.fn(), openLink: vi.fn() })
    publishDraft([{ type: 'text', text: 'a' }], source)
    expect(listener).toHaveBeenCalledWith([{ type: 'text', text: 'a' }], source)
    expect(currentDraft()).toEqual([{ type: 'text', text: 'a' }])
    unregister()
    expect(currentDraft()).toBeNull()
    unsubscribe()
  })
})
