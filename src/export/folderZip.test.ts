import { describe, expect, it } from 'vitest'
import { createFolder, moveFileToFolder, setFilePinned, setFolderColor } from '../core/folders'
import { createFile } from '../core/operations'
import { buildFolderMarkdownEntries, buildFolderZipEntries, parseFolderZip } from './folderZip'
import { toMarkdownExport } from './markdownCanvases'
import { addCanvas, addChild, replaceCanvas, updateContent } from '../core/operations'
import { createZip, readZip } from './zip'

const encoder = new TextEncoder()
const noImage = async () => undefined

describe('資料夾 zip', () => {
  const folder = setFolderColor(createFolder(100, '工作'), '#ff0000', 100)
  const a = setFilePinned(moveFileToFolder(createFile('會議', 100), folder.id, 100), true, 100)
  const b = moveFileToFolder(createFile('會議', 200), folder.id, 100)

  it('匯出再解析：名稱、顏色與所有檔案內容一致；同名檔案加編號', async () => {
    const entries = await buildFolderZipEntries(folder, [a, b], noImage, 500)
    expect(entries.map((e) => e.name)).toEqual(['folder.json', '會議.json', '會議 2.json'])
    const zipped = await readZip(createZip(entries))
    const result = parseFolderZip(zipped!)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.folder.name).toBe('工作')
    expect(result.folder.color).toBe('#ff0000')
    expect(result.folder.files.map((f) => f.file)).toEqual([a, b])
  })

  it('重新壓縮多一層資料夾也能解析', async () => {
    const entries = (await buildFolderZipEntries(folder, [a], noImage)).map((e) => ({ ...e, name: `工作/${e.name}` }))
    const result = parseFolderZip(entries)
    expect(result.ok && result.folder.files).toHaveLength(1)
  })

  it('沒有 folder.json、格式不符或任一檔案不合法時整包不匯入', async () => {
    const entries = await buildFolderZipEntries(folder, [a, b], noImage)
    expect(parseFolderZip(entries.slice(1))).toEqual({ ok: false, reason: 'format' })
    expect(parseFolderZip([{ name: 'folder.json', data: encoder.encode('{"format":"x"}') }, ...entries.slice(1)])).toEqual({
      ok: false,
      reason: 'format',
    })
    expect(parseFolderZip([...entries, { name: '壞掉.json', data: encoder.encode('{oops') }])).toEqual({ ok: false, reason: 'format' })
  })

  it('不正確的顏色不帶入', async () => {
    const entries = await buildFolderZipEntries({ ...folder, color: 'abc' }, [], noImage)
    const result = parseFolderZip(entries)
    expect(result.ok && result.folder.color).toBeUndefined()
  })
})

describe('資料夾 Markdown zip', () => {
  it('每個檔案一個子資料夾，內容同單檔 Markdown；同名檔案加編號；圖片放在各自的 images/', async () => {
    const withImage = (() => {
      const file = createFile('會議', 100)
      const [canvas] = file.canvases
      const { canvas: added, nodeId } = addChild(canvas, canvas.rootId, 100)
      return replaceCanvas(file, updateContent(added, nodeId!, [{ type: 'image', assetId: 'img', width: 10, height: 10 }], 100))
    })()
    const second = addCanvas(createFile('會議', 200), '第二張', 200).file
    const load = async (id: string) => (id === 'img' ? new Blob(['x'], { type: 'image/jpeg' }) : undefined)
    const entries = await buildFolderMarkdownEntries([withImage, second], load)
    const decoder = new TextDecoder()
    const names = entries.map((e) => e.name)
    expect(names).toContain('會議/images/1.jpg')
    const expected = toMarkdownExport(withImage, () => 'jpg').docs[0]
    expect(decoder.decode(entries.find((e) => e.name === `會議/${expected.fileName}`)!.data)).toBe(expected.text)
    expect(names.filter((n) => n.startsWith('會議 2/'))).toHaveLength(2)
  })
})

