import type { MindFile, MindNode } from './model'

type Nodes = Record<string, MindNode>

const changed = (node: MindNode, base: MindNode | undefined) => !base || node.updatedAt !== base.updatedAt

/** 兩邊都有的節點：只有一邊改過取那邊，都改過取修改時間較晚者 */
function pickNode(local: MindNode, remote: MindNode, base: MindNode | undefined): MindNode {
  if (base) {
    if (!changed(local, base)) return remote
    if (!changed(remote, base)) return local
  }
  return remote.updatedAt > local.updatedAt ? remote : local
}

/** 只有一邊改過的欄位取那邊，都改過取檔案修改時間較晚者 */
function pickField<T>(local: MindFile, remote: MindFile, base: MindFile | undefined, value: (file: MindFile) => T): T {
  if (base) {
    if (value(local) === value(base)) return value(remote)
    if (value(remote) === value(base)) return value(local)
  }
  return remote.updatedAt > local.updatedAt ? value(remote) : value(local)
}

/** 加入節點與它在 source 中的祖先、子孫 */
function rescue(id: string, source: Nodes, result: Nodes) {
  let current: string | null = source[id].parentId
  while (current !== null && !result[current] && source[current]) {
    result[current] = source[current]
    current = source[current].parentId
  }
  const stack = [id]
  while (stack.length > 0) {
    const nodeId = stack.pop()!
    if (!source[nodeId]) continue
    result[nodeId] ??= source[nodeId]
    stack.push(...source[nodeId].children)
  }
}

function reachesRoot(nodes: Nodes, id: string, rootId: string): boolean {
  const seen = new Set<string>()
  let current: string | null = id
  while (current !== null && !seen.has(current)) {
    if (current === rootId) return true
    seen.add(current)
    current = nodes[current]?.parentId ?? null
  }
  return false
}

/** 依各節點的 parentId 重建 children：保留原順序，缺少的依另一邊的順序補在後面；接不回根節點的改掛在根節點下 */
function repairTree(nodes: Nodes, rootId: string, local: Nodes, remote: Nodes): Nodes {
  const result: Nodes = { ...nodes }
  for (const id of Object.keys(result).sort()) {
    if (id !== rootId && !reachesRoot(result, id, rootId)) result[id] = { ...result[id], parentId: rootId }
  }
  const byParent = new Map<string, string[]>()
  for (const node of Object.values(result)) {
    if (node.parentId === null) continue
    byParent.set(node.parentId, [...(byParent.get(node.parentId) ?? []), node.id])
  }
  for (const [parentId, ids] of byParent) {
    const parent = result[parentId]
    const order = [...parent.children, ...(local[parentId]?.children ?? []), ...(remote[parentId]?.children ?? []), ...ids.sort()]
    const children = [...new Set(order)].filter((id) => result[id]?.parentId === parentId)
    if (children.join() !== parent.children.join()) result[parentId] = { ...parent, children }
  }
  for (const node of Object.values(result)) {
    if (!byParent.has(node.id) && node.children.length > 0) result[node.id] = { ...node, children: [] }
  }
  return result
}

/**
 * 以上次同步的版本（base）為基準合併本機與雲端：一個節點一個節點比對，
 * 同一節點都改過取修改時間較晚者；一邊刪除、一邊修改時保留修改的節點（含祖先與子孫）
 */
export function mergeFile(base: MindFile | undefined, local: MindFile, remote: MindFile): MindFile {
  const baseNodes = base?.nodes ?? {}
  const nodes: Nodes = {}
  const rescued: [string, Nodes][] = []
  for (const id of new Set([...Object.keys(local.nodes), ...Object.keys(remote.nodes)])) {
    const l = local.nodes[id]
    const r = remote.nodes[id]
    const b = baseNodes[id]
    if (l && r) nodes[id] = pickNode(l, r, b)
    else {
      const [node, source] = l ? [l, local.nodes] : [r, remote.nodes]
      if (!b) nodes[id] = node
      else if (changed(node, b)) rescued.push([id, source])
    }
  }
  for (const [id, source] of rescued) rescue(id, source, nodes)

  return {
    ...local,
    title: pickField(local, remote, base, (file) => file.title),
    layout: pickField(local, remote, base, (file) => file.layout),
    nodes: repairTree(nodes, local.rootId, local.nodes, remote.nodes),
    createdAt: Math.min(local.createdAt, remote.createdAt),
    updatedAt: Math.max(local.updatedAt, remote.updatedAt),
  }
}

/** 依鍵排序後序列化，忽略 undefined 欄位與鍵的順序 */
function stable(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stable)
  if (value === null || typeof value !== 'object') return value
  return Object.fromEntries(
    Object.keys(value)
      .sort()
      .filter((key) => (value as Record<string, unknown>)[key] !== undefined)
      .map((key) => [key, stable((value as Record<string, unknown>)[key])]),
  )
}

/** 兩份檔案內容是否相同（不論欄位順序） */
export function sameFile(a: MindFile, b: MindFile): boolean {
  return JSON.stringify(stable(a)) === JSON.stringify(stable(b))
}
