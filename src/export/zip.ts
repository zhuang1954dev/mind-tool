export interface ZipEntry {
  name: string
  data: Uint8Array
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c >>> 0
  }
  return table
})()

export function crc32(data: Uint8Array): number {
  let crc = 0xffffffff
  for (const byte of data) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

const UTF8_FLAG = 0x0800
const VERSION = 20

function dosTime(date: Date): { time: number; day: number } {
  return {
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2),
    day: ((Math.max(date.getFullYear(), 1980) - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
  }
}

class Writer {
  private chunks: Uint8Array[] = []
  length = 0

  bytes(data: Uint8Array) {
    this.chunks.push(data)
    this.length += data.length
  }

  numbers(values: [number, 2 | 4][]) {
    const buffer = new Uint8Array(values.reduce((sum, [, size]) => sum + size, 0))
    const view = new DataView(buffer.buffer)
    let offset = 0
    for (const [value, size] of values) {
      if (size === 2) view.setUint16(offset, value, true)
      else view.setUint32(offset, value, true)
      offset += size
    }
    this.bytes(buffer)
  }

  result(): Uint8Array<ArrayBuffer> {
    const out = new Uint8Array(this.length)
    let offset = 0
    for (const chunk of this.chunks) {
      out.set(chunk, offset)
      offset += chunk.length
    }
    return out
  }
}

/** 建立不壓縮（store）的 zip 檔 */
export function createZip(entries: ZipEntry[], date: Date = new Date()): Uint8Array<ArrayBuffer> {
  const { time, day } = dosTime(date)
  const encoder = new TextEncoder()
  const body = new Writer()
  const directory = new Writer()
  for (const entry of entries) {
    const name = encoder.encode(entry.name)
    const crc = crc32(entry.data)
    const size = entry.data.length
    const offset = body.length
    body.numbers([
      [0x04034b50, 4], [VERSION, 2], [UTF8_FLAG, 2], [0, 2], [time, 2], [day, 2],
      [crc, 4], [size, 4], [size, 4], [name.length, 2], [0, 2],
    ])
    body.bytes(name)
    body.bytes(entry.data)
    directory.numbers([
      [0x02014b50, 4], [VERSION, 2], [VERSION, 2], [UTF8_FLAG, 2], [0, 2], [time, 2], [day, 2],
      [crc, 4], [size, 4], [size, 4], [name.length, 2], [0, 2], [0, 2], [0, 2], [0, 2], [0, 4], [offset, 4],
    ])
    directory.bytes(name)
  }
  const out = new Writer()
  out.bytes(body.result())
  out.bytes(directory.result())
  out.numbers([
    [0x06054b50, 4], [0, 2], [0, 2], [entries.length, 2], [entries.length, 2],
    [directory.length, 4], [body.length, 4], [0, 2],
  ])
  return out.result()
}

const inflateRaw = async (data: Uint8Array<ArrayBuffer>): Promise<Uint8Array> => {
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

/** 讀取 zip 檔的所有檔案（不含資料夾項目）；支援不壓縮（store）與 deflate；格式不符時回傳 null */
export async function readZip(bytes: Uint8Array<ArrayBuffer>): Promise<ZipEntry[] | null> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const u16 = (at: number) => view.getUint16(at, true)
  const u32 = (at: number) => view.getUint32(at, true)
  let end = -1
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 22 - 0xffff); i--) {
    if (u32(i) === 0x06054b50) {
      end = i
      break
    }
  }
  if (end < 0) return null
  const count = u16(end + 10)
  let at = u32(end + 16)
  const decoder = new TextDecoder()
  const entries: ZipEntry[] = []
  try {
    for (let i = 0; i < count; i++) {
      if (u32(at) !== 0x02014b50) return null
      const method = u16(at + 10)
      const crc = u32(at + 16)
      const compressedSize = u32(at + 20)
      const nameLength = u16(at + 28)
      const extraLength = u16(at + 30)
      const commentLength = u16(at + 32)
      const localOffset = u32(at + 42)
      const name = decoder.decode(bytes.subarray(at + 46, at + 46 + nameLength))
      at += 46 + nameLength + extraLength + commentLength
      if (name.endsWith('/')) continue
      if (u32(localOffset) !== 0x04034b50) return null
      const start = localOffset + 30 + u16(localOffset + 26) + u16(localOffset + 28)
      const raw = bytes.slice(start, start + compressedSize)
      if (raw.length !== compressedSize) return null
      let data: Uint8Array
      if (method === 0) data = raw
      else if (method === 8) data = await inflateRaw(raw)
      else return null
      if (crc32(data) !== crc) return null
      entries.push({ name, data })
    }
  } catch {
    return null
  }
  return entries
}
