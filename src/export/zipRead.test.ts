import { describe, expect, it } from 'vitest'
import { crc32, createZip, readZip } from './zip'

const encoder = new TextEncoder()
const decoder = new TextDecoder()

async function deflateRaw(data: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  const stream = new Blob([data]).stream().pipeThrough(new CompressionStream('deflate-raw'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

/** 把只有一個檔案的 store zip 改成 deflate（其他 zip 工具重新壓縮的情況） */
async function deflatedZip(name: string, text: string): Promise<Uint8Array<ArrayBuffer>> {
  const plain = encoder.encode(text)
  const zip = createZip([{ name, data: await deflateRaw(plain) }])
  const view = new DataView(zip.buffer)
  const nameLength = encoder.encode(name).length
  const central = 30 + nameLength + view.getUint32(18, true)
  for (const [method, crc, size] of [
    [8, 14, 22],
    [central + 10, central + 16, central + 24],
  ]) {
    view.setUint16(method, 8, true)
    view.setUint32(crc, crc32(plain), true)
    view.setUint32(size, plain.length, true)
  }
  return zip
}

describe('readZip', () => {
  it('讀回 createZip 建立的檔案（含中文檔名與子資料夾）', async () => {
    const entries = [
      { name: '工作/會議.json', data: encoder.encode('{"a":1}') },
      { name: 'folder.json', data: encoder.encode('{}') },
    ]
    const result = await readZip(createZip(entries))
    expect(result?.map((e) => [e.name, decoder.decode(e.data)])).toEqual([
      ['工作/會議.json', '{"a":1}'],
      ['folder.json', '{}'],
    ])
  })

  it('讀取 deflate 壓縮的檔案', async () => {
    const text = '重複的內容'.repeat(50)
    const result = await readZip(await deflatedZip('a.json', text))
    expect(result?.map((e) => decoder.decode(e.data))).toEqual([text])
  })

  it('不是 zip 或內容損壞時回傳 null', async () => {
    expect(await readZip(encoder.encode('not a zip'))).toBeNull()
    const zip = createZip([{ name: 'a.txt', data: encoder.encode('hello') }])
    zip[30 + 5] ^= 0xff
    expect(await readZip(zip)).toBeNull()
  })
})
