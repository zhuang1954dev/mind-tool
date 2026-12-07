import { describe, expect, it } from 'vitest'
import { addChild, createFile, updateContent } from '../core/operations'
import { exportFileName } from './fileName'
import { blobToDataUrl, buildExport, dataUrlToBlob, imageAssetIds, parseExport, prepareImport } from './jsonFile'

function sampleFile() {
  const file = createFile('主題', 100)
  const { file: withChild, nodeId } = addChild(file, file.rootId, 100)
  const withImages = updateContent(
    withChild,
    nodeId!,
    [
      { type: 'text', text: '子節點' },
      { type: 'formula', latex: 'x^2' },
      { type: 'image', assetId: 'a', width: 40, height: 20 },
      { type: 'image', assetId: 'b', width: 40, height: 20 },
    ],
    100,
  )
  return updateContent(withImages, file.rootId, [{ type: 'image', assetId: 'a', width: 40, height: 20 }], 100)
}

describe('JSON 匯出', () => {
  it('列出用到的圖片，不重複', () => {
    expect(imageAssetIds(sampleFile()).sort()).toEqual(['a', 'b'])
  })

  it('Blob 轉為 data URL', async () => {
    const blob = new Blob([new Uint8Array([0, 1, 255])], { type: 'image/png' })
    expect(await blobToDataUrl(blob)).toBe('data:image/png;base64,AAH/')
  })

  it('匯出內容含完整檔案與圖片，讀不到的圖片略過', async () => {
    const file = sampleFile()
    const blobs: Record<string, Blob> = { a: new Blob(['A'], { type: 'image/png' }) }
    const result = await buildExport(file, async (id) => blobs[id], 500)
    expect(result).toEqual({
      format: 'mind-tool',
      version: 1,
      exportedAt: 500,
      file,
      assets: { a: 'data:image/png;base64,QQ==' },
    })
    expect(JSON.parse(JSON.stringify(result))).toEqual(result)
  })

  it('檔名去掉不能用的字元', () => {
    expect(exportFileName('a/b:c?', 'json')).toBe('a_b_c_.json')
    expect(exportFileName('  ', 'md')).toBe('未命名.md')
  })
})

describe('JSON 匯入', () => {
  async function exported() {
    const blobs: Record<string, Blob> = {
      a: new Blob(['A'], { type: 'image/png' }),
      b: new Blob(['B'], { type: 'image/jpeg' }),
    }
    return buildExport(sampleFile(), async (id) => blobs[id], 500)
  }

  it('匯出再解析，內容完全一致', async () => {
    const data = await exported()
    expect(parseExport(JSON.stringify(data))).toEqual(data)
  })

  it('格式不符時回傳 null', async () => {
    const data = await exported()
    const broken = (change: (copy: ReturnType<typeof structuredClone<typeof data>>) => void) => {
      const copy = structuredClone(data)
      change(copy)
      return JSON.stringify(copy)
    }
    expect(parseExport('不是 JSON')).toBeNull()
    expect(parseExport('{}')).toBeNull()
    expect(parseExport(broken((c) => Object.assign(c, { version: 2 })))).toBeNull()
    expect(parseExport(broken((c) => Object.assign(c, { format: 'other' })))).toBeNull()
    expect(parseExport(broken((c) => (c.file.rootId = 'missing')))).toBeNull()
    expect(parseExport(broken((c) => c.file.nodes[c.file.rootId].children.push('missing')))).toBeNull()
    expect(parseExport(broken((c) => Object.assign(c.file.nodes[c.file.rootId], { content: [{ type: 'x' }] })))).toBeNull()
    expect(parseExport(broken((c) => Object.assign(c.assets, { a: 'http://example.com/a.png' })))).toBeNull()
    // 沒有連到根節點的節點
    expect(
      parseExport(
        broken((c) => {
          const root = c.file.nodes[c.file.rootId]
          c.file.nodes.orphan = { ...root, id: 'orphan', parentId: root.id, children: [] }
        }),
      ),
    ).toBeNull()
  })

  it('匯入為新檔案：檔案與圖片換新 ID，節點內容不變', async () => {
    const data = await exported()
    let n = 0
    const result = prepareImport(data, () => `new${++n}`, 900)
    const ids = Object.fromEntries(result.assets.map((asset, i) => [Object.keys(data.assets)[i], asset.id]))
    expect(result.assets.map((asset) => asset.dataUrl)).toEqual(Object.values(data.assets))
    expect(result.file.id).not.toBe(data.file.id)
    expect(result.file.updatedAt).toBe(900)
    const remap = (assetId: string) => ids[assetId]
    for (const [id, node] of Object.entries(data.file.nodes)) {
      expect(result.file.nodes[id]).toEqual({
        ...node,
        content: node.content.map((segment) =>
          segment.type === 'image' ? { ...segment, assetId: remap(segment.assetId) } : segment,
        ),
      })
    }
    const { id: _id, updatedAt: _u, nodes: _n, ...rest } = result.file
    const { id: _id2, updatedAt: _u2, nodes: _n2, ...original } = data.file
    expect(rest).toEqual(original)
  })

  it('data URL 還原為 Blob', async () => {
    const blob = new Blob([new Uint8Array([0, 1, 255])], { type: 'image/png' })
    const back = dataUrlToBlob(await blobToDataUrl(blob))
    expect(back.type).toBe('image/png')
    expect([...new Uint8Array(await back.arrayBuffer())]).toEqual([0, 1, 255])
  })
})
