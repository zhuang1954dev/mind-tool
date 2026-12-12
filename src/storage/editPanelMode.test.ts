import { describe, expect, it } from 'vitest'
import { createEditPanelModeStorage } from './editPanelMode'

function memoryStorage() {
  const map = new Map<string, string>()
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
  }
}

describe('editPanelMode', () => {
  it('預設為兩者', () => {
    expect(createEditPanelModeStorage(memoryStorage()).get()).toBe('both')
  })

  it('記住上次使用的模式', () => {
    const backing = memoryStorage()
    createEditPanelModeStorage(backing).set('render')
    expect(createEditPanelModeStorage(backing).get()).toBe('render')
  })

  it('紀錄不正確時為兩者', () => {
    const backing = memoryStorage()
    backing.setItem('sprout-edit-panel-mode', 'x')
    expect(createEditPanelModeStorage(backing).get()).toBe('both')
  })

  it('瀏覽器不允許存取時為兩者，寫入不出錯', () => {
    const failing = {
      getItem: () => {
        throw new Error('denied')
      },
      setItem: () => {
        throw new Error('denied')
      },
    }
    const modes = createEditPanelModeStorage(failing)
    expect(() => modes.set('source')).not.toThrow()
    expect(modes.get()).toBe('both')
  })
})
