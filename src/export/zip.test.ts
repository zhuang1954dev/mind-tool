import { describe, expect, it } from 'vitest'
import { crc32, createZip } from './zip'

const bytes = (text: string) => new TextEncoder().encode(text)

/** 依中央目錄讀回檔案，驗證結構 */
function readZip(zip: Uint8Array): { name: string; data: string; crc: number }[] {
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength)
  const end = zip.length - 22
  expect(view.getUint32(end, true)).toBe(0x06054b50)
  const count = view.getUint16(end + 10, true)
  let offset = view.getUint32(end + 16, true)
  const decoder = new TextDecoder()
  const files = []
  for (let i = 0; i < count; i++) {
    expect(view.getUint32(offset, true)).toBe(0x02014b50)
    const crc = view.getUint32(offset + 16, true)
    const size = view.getUint32(offset + 20, true)
    const nameLength = view.getUint16(offset + 28, true)
    const local = view.getUint32(offset + 42, true)
    const name = decoder.decode(zip.subarray(offset + 46, offset + 46 + nameLength))
    expect(view.getUint32(local, true)).toBe(0x04034b50)
    const localName = view.getUint16(local + 26, true)
    const start = local + 30 + localName
    files.push({ name, data: decoder.decode(zip.subarray(start, start + size)), crc })
    offset += 46 + nameLength
  }
  return files
}

describe('zip', () => {
  it('crc32', () => {
    expect(crc32(bytes('123456789'))).toBe(0xcbf43926)
  })

  it('打包多個檔案（中文檔名），可依目錄讀回', () => {
    const zip = createZip([
      { name: '筆記.md', data: bytes('# 標題\n') },
      { name: 'images/1.png', data: bytes('PNG') },
    ])
    expect(readZip(zip)).toEqual([
      { name: '筆記.md', data: '# 標題\n', crc: crc32(bytes('# 標題\n')) },
      { name: 'images/1.png', data: 'PNG', crc: crc32(bytes('PNG')) },
    ])
  })
})
