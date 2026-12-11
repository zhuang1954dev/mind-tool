import { describe, expect, it } from 'vitest'
import type { ClipNode } from '../core/clipboardTree'
import { localizePayloadContent, localizeTrees } from './clipboardContent'

const io = { load: async () => undefined, save: async () => 'x' }

/** 10000 層單線分支（#140） */
function chainTree(): ClipNode {
  let tree: ClipNode = { content: [{ type: 'text', text: '9999' }], style: {}, collapsed: false, children: [] }
  for (let i = 9998; i >= 0; i--) tree = { content: [{ type: 'text', text: `${i}` }], style: {}, collapsed: false, children: [tree] }
  return tree
}

describe('深層分支（#140）', () => {
  it('10000 層的分支也能貼上為節點', async () => {
    let [tree] = await localizeTrees({ kind: 'nodes', fileId: 'f', trees: [chainTree()] }, 'f', io)
    let depth = 1
    while (tree.children.length > 0) {
      tree = tree.children[0]
      depth++
    }
    expect(depth).toBe(10000)
    expect(tree.content).toEqual([{ type: 'text', text: '9999' }])
  })

  it('10000 層的分支也能貼到編輯器，每個節點一行', async () => {
    const content = await localizePayloadContent({ kind: 'nodes', fileId: 'f', trees: [chainTree()] }, 'f', io)
    const lines = content.map((segment) => (segment.type === 'text' ? segment.text : '')).join('').split('\n')
    expect(lines).toHaveLength(10000)
    expect(lines[9999]).toBe('9999')
  })
})
