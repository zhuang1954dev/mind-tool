import { describe, expect, it } from 'vitest'
import { addChild, createFile, setCollapsed, updateContent } from '../core/operations'
import { toMarkdown } from './markdown'

function sampleFile() {
  let file = createFile('中心', 100)
  const first = addChild(file, file.rootId, 100)
  file = updateContent(
    first.file,
    first.nodeId!,
    [
      { type: 'text', text: '面積 ' },
      { type: 'formula', latex: '\\pi r^2' },
      { type: 'text', text: '\n第二行 $5' },
      { type: 'image', assetId: 'a', width: 40, height: 20 },
    ],
    100,
  )
  const grand = addChild(file, first.nodeId!, 100)
  file = updateContent(grand.file, grand.nodeId!, [{ type: 'image', assetId: 'b', width: 40, height: 20 }], 100)
  const deep = addChild(file, grand.nodeId!, 100)
  file = updateContent(deep.file, deep.nodeId!, [{ type: 'text', text: '孫' }], 100)
  file = setCollapsed(file, grand.nodeId!, true, 100)
  const second = addChild(file, file.rootId, 100)
  return updateContent(second.file, second.nodeId!, [{ type: 'text', text: '乙' }], 100)
}

describe('Markdown 匯出', () => {
  it('依層級縮排成 - 清單，公式為 $...$，錢號跳脫，圖片略過，收合的子節點也輸出', () => {
    expect(toMarkdown(sampleFile())).toBe(
      ['- 中心', '  - 面積 $\\pi r^2$ 第二行 \\$5', '    -', '      - 孫', '  - 乙', ''].join('\n'),
    )
  })
})
