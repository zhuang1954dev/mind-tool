import { describe, expect, it } from 'vitest'
import { createFolderExpandedStorage } from './folderExpanded'

function memory() {
  const data = new Map<string, string>()
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  }
}

describe('資料夾展開狀態', () => {
  it('沒有紀錄時全部收合，寫入後讀回', () => {
    const storage = createFolderExpandedStorage(memory())
    expect(storage.get()).toEqual(new Set())
    storage.set(new Set(['a', 'b']))
    expect(storage.get()).toEqual(new Set(['a', 'b']))
  })

  it('紀錄不正確或無法存取時視為全部收合', () => {
    const broken = memory()
    broken.setItem('sprout-expanded-folders', '{oops')
    expect(createFolderExpandedStorage(broken).get()).toEqual(new Set())
    const denied = {
      getItem: () => {
        throw new Error('denied')
      },
      setItem: () => {
        throw new Error('denied')
      },
    }
    const storage = createFolderExpandedStorage(denied)
    expect(storage.get()).toEqual(new Set())
    expect(() => storage.set(new Set(['a']))).not.toThrow()
  })
})
