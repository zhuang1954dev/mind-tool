import { describe, expect, it } from 'vitest'
import {
  addChild,
  addSibling,
  createFile,
  deleteNode,
  moveNode,
  renameFile,
  setLayout,
  setStyle,
  setCollapsed,
  setFormula,
  setImage,
  updateText,
} from './operations'
import type { MindFile } from './model'

const T0 = 1000
const T1 = 2000

function childrenOf(file: MindFile, id: string): string[] {
  return file.nodes[id].children
}

// root
// ├─ a
// │  └─ a1
// └─ b
function sample() {
  let file = createFile('主題', T0)
  const root = file.rootId
  let r = addChild(file, root, T0)
  file = r.file
  const a = r.nodeId!
  r = addChild(file, root, T0)
  file = r.file
  const b = r.nodeId!
  r = addChild(file, a, T0)
  file = r.file
  const a1 = r.nodeId!
  return { file, root, a, b, a1 }
}

describe('createFile', () => {
  it('建立含根節點的檔案', () => {
    const file = createFile('主題', T0)
    const root = file.nodes[file.rootId]
    expect(file.title).toBe('主題')
    expect(file.layout).toBe('mindmap')
    expect(file.createdAt).toBe(T0)
    expect(file.updatedAt).toBe(T0)
    expect(root.text).toBe('主題')
    expect(root.parentId).toBeNull()
    expect(root.children).toEqual([])
    expect(root.collapsed).toBe(false)
    expect(root.style).toEqual({})
    expect(Object.keys(file.nodes)).toHaveLength(1)
  })

  it('每個檔案與節點有不同的 ID', () => {
    const f1 = createFile('x', T0)
    const f2 = createFile('x', T0)
    expect(f1.id).not.toBe(f2.id)
    expect(f1.rootId).not.toBe(f2.rootId)
    expect(f1.id).not.toBe(f1.rootId)
  })
})

describe('addChild', () => {
  it('在最後新增子節點並更新時間戳記', () => {
    const { file, root, a, b } = sample()
    const { file: next, nodeId } = addChild(file, root, T1)
    expect(childrenOf(next, root)).toEqual([a, b, nodeId])
    expect(next.nodes[nodeId!].parentId).toBe(root)
    expect(next.nodes[nodeId!].text).toBe('')
    expect(next.nodes[nodeId!].updatedAt).toBe(T1)
    expect(next.nodes[root].updatedAt).toBe(T1)
    expect(next.updatedAt).toBe(T1)
  })

  it('不修改原檔案', () => {
    const { file, root } = sample()
    const before = structuredClone(file)
    addChild(file, root, T1)
    expect(file).toEqual(before)
  })

  it('父節點不存在時回傳原檔案', () => {
    const { file } = sample()
    expect(addChild(file, 'missing', T1)).toEqual({ file, nodeId: null })
  })
})

describe('addSibling', () => {
  it('新增在指定節點的下一個位置', () => {
    const { file, root, a, b } = sample()
    const { file: next, nodeId } = addSibling(file, a, T1)
    expect(childrenOf(next, root)).toEqual([a, nodeId, b])
    expect(next.nodes[nodeId!].parentId).toBe(root)
  })

  it('根節點不能新增同層節點', () => {
    const { file, root } = sample()
    const result = addSibling(file, root, T1)
    expect(result.file).toBe(file)
    expect(result.nodeId).toBeNull()
  })

  it('節點不存在時回傳原檔案', () => {
    const { file } = sample()
    expect(addSibling(file, 'missing', T1).file).toBe(file)
  })
})

describe('deleteNode', () => {
  it('刪除節點與整個子樹', () => {
    const { file, root, a, b, a1 } = sample()
    const next = deleteNode(file, a, T1)
    expect(childrenOf(next, root)).toEqual([b])
    expect(next.nodes[a]).toBeUndefined()
    expect(next.nodes[a1]).toBeUndefined()
    expect(next.nodes[root].updatedAt).toBe(T1)
    expect(next.updatedAt).toBe(T1)
  })

  it('根節點不能刪除', () => {
    const { file, root } = sample()
    expect(deleteNode(file, root, T1)).toBe(file)
  })

  it('節點不存在時回傳原檔案', () => {
    const { file } = sample()
    expect(deleteNode(file, 'missing', T1)).toBe(file)
  })
})

describe('updateText', () => {
  it('修改文字並更新時間戳記', () => {
    const { file, a } = sample()
    const next = updateText(file, a, '新文字', T1)
    expect(next.nodes[a].text).toBe('新文字')
    expect(next.nodes[a].updatedAt).toBe(T1)
    expect(next.updatedAt).toBe(T1)
  })

  it('文字相同時回傳原檔案', () => {
    const { file, a } = sample()
    expect(updateText(file, a, '', T1)).toBe(file)
  })

  it('節點不存在時回傳原檔案', () => {
    const { file } = sample()
    expect(updateText(file, 'missing', 'x', T1)).toBe(file)
  })
})

describe('moveNode', () => {
  it('移到其他父節點的指定位置', () => {
    const { file, root, a, b, a1 } = sample()
    const next = moveNode(file, b, a, 0, T1)
    expect(childrenOf(next, root)).toEqual([a])
    expect(childrenOf(next, a)).toEqual([b, a1])
    expect(next.nodes[b].parentId).toBe(a)
    expect(next.nodes[b].updatedAt).toBe(T1)
    expect(next.nodes[root].updatedAt).toBe(T1)
    expect(next.nodes[a].updatedAt).toBe(T1)
  })

  it('同一父節點內調整順序', () => {
    const { file, root, a, b } = sample()
    const next = moveNode(file, a, root, 1, T1)
    expect(childrenOf(next, root)).toEqual([b, a])
  })

  it('位置超出範圍時放在最後', () => {
    const { file, root, a, b } = sample()
    const next = moveNode(file, a, root, 99, T1)
    expect(childrenOf(next, root)).toEqual([b, a])
  })

  it('位置不變時回傳原檔案', () => {
    const { file, root, a } = sample()
    expect(moveNode(file, a, root, 0, T1)).toBe(file)
  })

  it('根節點不能移動', () => {
    const { file, root, a } = sample()
    expect(moveNode(file, root, a, 0, T1)).toBe(file)
  })

  it('不能移到自己底下', () => {
    const { file, a } = sample()
    expect(moveNode(file, a, a, 0, T1)).toBe(file)
  })

  it('不能移到自己的子孫底下', () => {
    const { file, a, a1 } = sample()
    expect(moveNode(file, a, a1, 0, T1)).toBe(file)
  })

  it('節點或目標不存在時回傳原檔案', () => {
    const { file, root, a } = sample()
    expect(moveNode(file, 'missing', root, 0, T1)).toBe(file)
    expect(moveNode(file, a, 'missing', 0, T1)).toBe(file)
  })
})

describe('setCollapsed', () => {
  it('收合與展開', () => {
    const { file, a } = sample()
    const collapsed = setCollapsed(file, a, true, T1)
    expect(collapsed.nodes[a].collapsed).toBe(true)
    expect(collapsed.nodes[a].updatedAt).toBe(T1)
    expect(setCollapsed(collapsed, a, false, T1).nodes[a].collapsed).toBe(false)
  })

  it('狀態相同時回傳原檔案', () => {
    const { file, a } = sample()
    expect(setCollapsed(file, a, false, T1)).toBe(file)
  })

  it('節點不存在時回傳原檔案', () => {
    const { file } = sample()
    expect(setCollapsed(file, 'missing', true, T1)).toBe(file)
  })
})

describe('renameFile', () => {
  it('修改標題並更新時間戳記，節點不變', () => {
    const { file } = sample()
    const next = renameFile(file, '新標題', T1)
    expect(next.title).toBe('新標題')
    expect(next.updatedAt).toBe(T1)
    expect(next.nodes).toBe(file.nodes)
  })

  it('標題相同時回傳原檔案', () => {
    const { file } = sample()
    expect(renameFile(file, '主題', T1)).toBe(file)
  })
})

describe('setLayout', () => {
  it('切換版面並更新時間戳記', () => {
    const { file } = sample()
    const next = setLayout(file, 'logic', T1)
    expect(next.layout).toBe('logic')
    expect(next.updatedAt).toBe(T1)
  })

  it('版面相同時回傳原檔案', () => {
    const { file } = sample()
    expect(setLayout(file, 'mindmap', T1)).toBe(file)
  })
})

describe('setStyle', () => {
  it('套用樣式並更新時間戳記，保留其他欄位', () => {
    const { file, a } = sample()
    const colored = setStyle(file, a, { background: '#fed7d7' }, T1)
    const next = setStyle(colored, a, { fontSize: 20, shape: 'ellipse' }, T1)
    expect(next.nodes[a].style).toEqual({ background: '#fed7d7', fontSize: 20, shape: 'ellipse' })
    expect(next.nodes[a].updatedAt).toBe(T1)
    expect(next.updatedAt).toBe(T1)
  })

  it('值為 undefined 時移除該欄位', () => {
    const { file, a } = sample()
    const colored = setStyle(file, a, { color: '#e53e3e', fontSize: 16 }, T1)
    expect(setStyle(colored, a, { color: undefined }, T1).nodes[a].style).toEqual({ fontSize: 16 })
  })

  it('沒有變化或節點不存在時回傳原檔案', () => {
    const { file, a } = sample()
    const colored = setStyle(file, a, { color: '#e53e3e' }, T1)
    expect(setStyle(colored, a, { color: '#e53e3e' }, T1)).toBe(colored)
    expect(setStyle(file, a, { color: undefined }, T1)).toBe(file)
    expect(setStyle(file, 'missing', { color: '#e53e3e' }, T1)).toBe(file)
  })
})

describe('setFormula', () => {
  it('設定公式並去除前後空白', () => {
    const { file, a } = sample()
    const next = setFormula(file, a, '  x^2  ', T1)
    expect(next.nodes[a].formula).toBe('x^2')
    expect(next.nodes[a].updatedAt).toBe(T1)
    expect(next.updatedAt).toBe(T1)
  })

  it('空白時移除公式', () => {
    const { file, a } = sample()
    const withFormula = setFormula(file, a, 'x^2', T1)
    expect('formula' in setFormula(withFormula, a, '  ', T1).nodes[a]).toBe(false)
  })

  it('沒有變化或節點不存在時回傳原檔案', () => {
    const { file, a } = sample()
    const withFormula = setFormula(file, a, 'x^2', T1)
    expect(setFormula(withFormula, a, 'x^2 ', T1)).toBe(withFormula)
    expect(setFormula(file, a, '', T1)).toBe(file)
    expect(setFormula(file, 'missing', 'x', T1)).toBe(file)
  })
})

describe('setImage', () => {
  const image = { assetId: 'img1', width: 200, height: 100 }

  it('設定與調整圖片並更新時間戳記', () => {
    const { file, a } = sample()
    const next = setImage(file, a, image, T1)
    expect(next.nodes[a].image).toEqual(image)
    expect(next.nodes[a].updatedAt).toBe(T1)
    const resized = setImage(next, a, { ...image, width: 100, height: 50 }, T1)
    expect(resized.nodes[a].image).toEqual({ assetId: 'img1', width: 100, height: 50 })
  })

  it('undefined 時移除圖片', () => {
    const { file, a } = sample()
    const withImage = setImage(file, a, image, T1)
    expect('image' in setImage(withImage, a, undefined, T1).nodes[a]).toBe(false)
  })

  it('沒有變化或節點不存在時回傳原檔案', () => {
    const { file, a } = sample()
    const withImage = setImage(file, a, image, T1)
    expect(setImage(withImage, a, { ...image }, T1)).toBe(withImage)
    expect(setImage(file, a, undefined, T1)).toBe(file)
    expect(setImage(file, 'missing', image, T1)).toBe(file)
  })
})
