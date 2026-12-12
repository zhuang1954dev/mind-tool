import { isColor } from './color'
import { createId } from './id'
import type { Canvas, MindFile, MindNode, Tag } from './model'

export const MAX_TAG_NAME_LENGTH = 20
export const MAX_NODE_TAGS = 10

export function tagsOf(file: MindFile): Record<string, Tag> {
  return file.tags ?? {}
}

/** 整理標籤名稱：去掉前後空白；空白、含空白或超過 20 個字時為 null */
export function normalizeTagName(name: string): string | null {
  const trimmed = name.trim()
  if (!trimmed || /\s/.test(trimmed) || [...trimmed].length > MAX_TAG_NAME_LENGTH) return null
  return trimmed
}

/** 名稱相同（不分大小寫）的標籤 */
export function findTagByName(file: MindFile, name: string): Tag | undefined {
  const key = name.toLocaleLowerCase()
  return Object.values(tagsOf(file)).find((tag) => tag.name.toLocaleLowerCase() === key)
}

/** 新標籤的顏色：依序使用 colors，用完從頭開始 */
export function nextTagColor(file: MindFile, colors: readonly string[]): string {
  return colors[Object.keys(tagsOf(file)).length % colors.length]
}

/** 節點貼著的標籤（依加入順序）；清單中已不存在的略過 */
export function nodeTags(all: Record<string, Tag> | undefined, node: MindNode): Tag[] {
  return (node.tags ?? []).flatMap((id) => (all?.[id] ? [all[id]] : []))
}

/** 依名稱排序的標籤清單 */
export function sortedTags(file: MindFile): Tag[] {
  return Object.values(tagsOf(file)).sort((a, b) => a.name.localeCompare(b.name))
}

function withTags(file: MindFile, tags: Record<string, Tag>, now: number): MindFile {
  const next = { ...file, updatedAt: now }
  if (Object.keys(tags).length > 0) next.tags = tags
  else delete next.tags
  return next
}

function withNodeTags(node: MindNode, tags: string[], now: number): MindNode {
  const next = { ...node, updatedAt: now }
  if (tags.length > 0) next.tags = tags
  else delete next.tags
  return next
}

/** 每個畫布中貼著標籤的節點改用 map 的結果；沒有節點改變的畫布維持原樣 */
function mapNodeTags(file: MindFile, map: (tags: string[]) => string[], now: number): MindFile {
  const canvases = file.canvases.map((canvas): Canvas => {
    let nodes: Record<string, MindNode> | null = null
    for (const node of Object.values(canvas.nodes)) {
      if (!node.tags) continue
      const next = map(node.tags)
      if (next.length === node.tags.length && next.every((id, i) => id === node.tags![i])) continue
      nodes ??= { ...canvas.nodes }
      nodes[node.id] = withNodeTags(node, next, now)
    }
    return nodes ? { ...canvas, nodes, updatedAt: now } : canvas
  })
  return { ...file, canvases }
}

/** 替節點貼上或撕下標籤；節點不存在、標籤不存在、已是該狀態或已滿 10 個時回傳原檔案 */
export function setNodeTag(file: MindFile, canvasId: string, nodeId: string, tagId: string, on: boolean, now: number = Date.now()): MindFile {
  const canvas = file.canvases.find((c) => c.id === canvasId)
  const node = canvas?.nodes[nodeId]
  if (!canvas || !node || !tagsOf(file)[tagId]) return file
  const current = node.tags ?? []
  if (current.includes(tagId) === on) return file
  if (on && current.length >= MAX_NODE_TAGS) return file
  const tags = on ? [...current, tagId] : current.filter((id) => id !== tagId)
  const nextCanvas = { ...canvas, nodes: { ...canvas.nodes, [nodeId]: withNodeTags(node, tags, now) }, updatedAt: now }
  return { ...file, canvases: file.canvases.map((c) => (c.id === canvasId ? nextCanvas : c)), updatedAt: now }
}

/**
 * 以名稱替節點加上標籤：同名（不分大小寫）的標籤已存在時使用它，否則以 color 新增
 * 名稱不正確或無法貼上時回傳原檔案
 */
export function addTagByName(
  file: MindFile,
  canvasId: string,
  nodeId: string,
  name: string,
  color: string,
  now: number = Date.now(),
): MindFile {
  const normalized = normalizeTagName(name)
  const node = file.canvases.find((c) => c.id === canvasId)?.nodes[nodeId]
  if (!normalized || !node || (node.tags?.length ?? 0) >= MAX_NODE_TAGS) return file
  const existing = findTagByName(file, normalized)
  if (existing) return setNodeTag(file, canvasId, nodeId, existing.id, true, now)
  const tag: Tag = { id: createId(), name: normalized, color, updatedAt: now }
  return setNodeTag(withTags(file, { ...tagsOf(file), [tag.id]: tag }, now), canvasId, nodeId, tag.id, true, now)
}

/**
 * 改名：名稱不正確或沒有改變時回傳原檔案
 * 新名稱已被其他標籤使用時合併成該標籤（保留它的顏色），原本的節點改貼該標籤
 */
export function renameTag(file: MindFile, tagId: string, name: string, now: number = Date.now()): MindFile {
  const tag = tagsOf(file)[tagId]
  const normalized = normalizeTagName(name)
  if (!tag || !normalized || normalized === tag.name) return file
  const other = findTagByName(file, normalized)
  if (other && other.id !== tagId) {
    const tags = { ...tagsOf(file) }
    delete tags[tagId]
    const merged = mapNodeTags(file, (ids) => [...new Set(ids.map((id) => (id === tagId ? other.id : id)))], now)
    return withTags(merged, tags, now)
  }
  return withTags(file, { ...tagsOf(file), [tagId]: { ...tag, name: normalized, updatedAt: now } }, now)
}

/** 改顏色；顏色不正確或沒有改變時回傳原檔案 */
export function recolorTag(file: MindFile, tagId: string, color: string, now: number = Date.now()): MindFile {
  const tag = tagsOf(file)[tagId]
  if (!tag || !isColor(color) || tag.color === color) return file
  return withTags(file, { ...tagsOf(file), [tagId]: { ...tag, color, updatedAt: now } }, now)
}

/** 刪除標籤，所有畫布中的節點一併撕下 */
export function deleteTag(file: MindFile, tagId: string, now: number = Date.now()): MindFile {
  if (!tagsOf(file)[tagId]) return file
  const tags = { ...tagsOf(file) }
  delete tags[tagId]
  return withTags(
    mapNodeTags(file, (ids) => ids.filter((id) => id !== tagId), now),
    tags,
    now,
  )
}
