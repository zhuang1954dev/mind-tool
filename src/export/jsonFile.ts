import { isSegment } from '../core/clipboardTree'
import type { MindFile, MindNode } from '../core/model'

export const EXPORT_FORMAT = 'mind-tool'
export const EXPORT_VERSION = 1

/** 匯出的 JSON：檔案本身與以 data URL 內嵌的圖片 */
export interface ExportedFile {
  format: typeof EXPORT_FORMAT
  version: number
  exportedAt: number
  file: MindFile
  /** 圖片 ID → data URL */
  assets: Record<string, string>
}

/** 檔案中用到的圖片 ID（不重複） */
export function imageAssetIds(file: MindFile): string[] {
  const ids = new Set<string>()
  for (const node of Object.values(file.nodes)) {
    for (const segment of node.content) if (segment.type === 'image') ids.add(segment.assetId)
  }
  return [...ids]
}

export async function blobToDataUrl(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let binary = ''
  const CHUNK = 0x8000
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK))
  }
  return `data:${blob.type || 'application/octet-stream'};base64,${btoa(binary)}`
}

/** 組出匯出內容；讀不到的圖片不放入 */
export async function buildExport(
  file: MindFile,
  load: (assetId: string) => Promise<Blob | undefined>,
  now: number = Date.now(),
): Promise<ExportedFile> {
  const assets: Record<string, string> = {}
  for (const id of imageAssetIds(file)) {
    const blob = await load(id)
    if (blob) assets[id] = await blobToDataUrl(blob)
  }
  return { format: EXPORT_FORMAT, version: EXPORT_VERSION, exportedAt: now, file, assets }
}

/** 下載檔名：去掉檔名不能用的字元 */
export function exportFileName(title: string): string {
  const name = title.replace(/[\\/:*?"<>|]/g, '_').trim()
  return `${name || '未命名'}.json`
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function isNode(id: string, value: unknown): value is MindNode {
  return (
    isObject(value) &&
    value.id === id &&
    (value.parentId === null || typeof value.parentId === 'string') &&
    Array.isArray(value.children) &&
    value.children.every((child) => typeof child === 'string') &&
    Array.isArray(value.content) &&
    value.content.every(isSegment) &&
    typeof value.collapsed === 'boolean' &&
    isObject(value.style) &&
    typeof value.updatedAt === 'number'
  )
}

/** 每個節點都從根節點走得到、只出現一次，且父子關係一致 */
function isTree(nodes: Record<string, MindNode>, rootId: string): boolean {
  const root = nodes[rootId]
  if (!root || root.parentId !== null) return false
  const seen = new Set<string>()
  const walk = (node: MindNode): boolean => {
    if (seen.has(node.id)) return false
    seen.add(node.id)
    return node.children.every((id) => nodes[id]?.parentId === node.id && walk(nodes[id]))
  }
  return walk(root) && seen.size === Object.keys(nodes).length
}

function isMindFile(value: unknown): value is MindFile {
  if (!isObject(value) || !isObject(value.nodes)) return false
  const nodes = value.nodes
  return (
    typeof value.id === 'string' &&
    typeof value.title === 'string' &&
    typeof value.rootId === 'string' &&
    (value.layout === 'mindmap' || value.layout === 'logic') &&
    typeof value.createdAt === 'number' &&
    typeof value.updatedAt === 'number' &&
    Object.entries(nodes).every(([id, node]) => isNode(id, node)) &&
    isTree(nodes as Record<string, MindNode>, value.rootId)
  )
}

/** 解析匯出的 JSON；格式不符時回傳 null */
export function parseExport(text: string): ExportedFile | null {
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    return null
  }
  if (!isObject(value) || value.format !== EXPORT_FORMAT || value.version !== EXPORT_VERSION) return null
  if (typeof value.exportedAt !== 'number' || !isMindFile(value.file) || !isObject(value.assets)) return null
  if (!Object.values(value.assets).every((url) => typeof url === 'string' && url.startsWith('data:'))) return null
  return value as unknown as ExportedFile
}

export interface ImportedFile {
  file: MindFile
  assets: { id: string; dataUrl: string }[]
}

/** 匯入為新檔案：檔案與圖片換新 ID，節點與內容不變 */
export function prepareImport(data: ExportedFile, createId: () => string, now: number = Date.now()): ImportedFile {
  const assetIds = new Map<string, string>()
  const assets: ImportedFile['assets'] = []
  for (const [oldId, dataUrl] of Object.entries(data.assets)) {
    const id = createId()
    assetIds.set(oldId, id)
    assets.push({ id, dataUrl })
  }
  const nodes: Record<string, MindNode> = {}
  for (const [id, node] of Object.entries(data.file.nodes)) {
    nodes[id] = {
      ...node,
      content: node.content.map((segment) =>
        segment.type === 'image' && assetIds.has(segment.assetId)
          ? { ...segment, assetId: assetIds.get(segment.assetId)! }
          : segment,
      ),
    }
  }
  return { file: { ...data.file, id: createId(), nodes, updatedAt: now }, assets }
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const comma = dataUrl.indexOf(',')
  const header = dataUrl.slice(5, comma)
  const body = dataUrl.slice(comma + 1)
  const type = header.split(';')[0]
  if (!header.endsWith(';base64')) return new Blob([decodeURIComponent(body)], { type })
  const binary = atob(body)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return new Blob([bytes], { type })
}
