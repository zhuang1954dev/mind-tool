import { normalizeContent, plainText } from './content'
import { createId } from './id'
import type { Canvas, MindNode, NodeStyle, Segment } from './model'
import { sanitizeStyle } from './nodeStyle'

/** 複製出來的分支（不含 ID） */
export interface ClipNode {
  content: Segment[]
  style: NodeStyle
  collapsed: boolean
  children: ClipNode[]
}

/** 本工具剪貼簿格式：節點分支或編輯中選取的內容 */
export type ClipPayload =
  | { kind: 'nodes'; fileId: string; trees: ClipNode[] }
  | { kind: 'content'; fileId: string; content: Segment[] }

export function extractTree(canvas: Canvas, nodeId: string): ClipNode | null {
  const clip = (id: string): ClipNode | null => {
    const node = canvas.nodes[id]
    return node ? { content: node.content, style: node.style, collapsed: node.collapsed, children: [] } : null
  }
  const root = clip(nodeId)
  if (!root) return null
  const seen = new Set([nodeId])
  const stack: [string, ClipNode][] = [[nodeId, root]]
  while (stack.length > 0) {
    const [id, tree] = stack.pop()!
    for (const childId of canvas.nodes[id].children) {
      if (seen.has(childId)) continue
      seen.add(childId)
      const child = clip(childId)
      tree.children.push(child!)
      if (child) stack.push([childId, child])
    }
  }
  return root
}

/** 把分支加到 parentId 最後面（展開 parent），回傳新檔案與新增的頂層節點 ID */
export function insertTrees(
  canvas: Canvas,
  parentId: string,
  trees: ClipNode[],
  now: number = Date.now(),
): { canvas: Canvas; ids: string[] } {
  const parent = canvas.nodes[parentId]
  if (!parent || trees.length === 0) return { canvas, ids: [] }
  const nodes = { ...canvas.nodes }
  const ids: string[] = []
  const stack = trees.map((tree) => ({ tree, parentId, siblings: ids })).reverse()
  while (stack.length > 0) {
    const { tree, parentId: parent, siblings } = stack.pop()!
    const id = createId()
    const node: MindNode = {
      id,
      parentId: parent,
      children: [],
      content: normalizeContent(tree.content),
      collapsed: tree.collapsed && tree.children.length > 0,
      style: sanitizeStyle(tree.style),
      updatedAt: now,
    }
    nodes[id] = node
    siblings.push(id)
    for (let i = tree.children.length - 1; i >= 0; i--) {
      stack.push({ tree: tree.children[i], parentId: id, siblings: node.children })
    }
  }
  nodes[parentId] = { ...parent, collapsed: false, children: [...parent.children, ...ids], updatedAt: now }
  return { canvas: { ...canvas, nodes, updatedAt: now }, ids }
}

/** 縮排大綱文字：一個節點一行，子節點多一個 tab；節點內換行改為空白 */
export function outlineText(trees: ClipNode[]): string {
  const lines: string[] = []
  const stack = trees.map((tree) => ({ tree, depth: 0 })).reverse()
  while (stack.length > 0) {
    const { tree, depth } = stack.pop()!
    lines.push('\t'.repeat(depth) + plainText(tree.content).replace(/\n/g, ' '))
    for (let i = tree.children.length - 1; i >= 0; i--) stack.push({ tree: tree.children[i], depth: depth + 1 })
  }
  return lines.join('\n')
}

function splitLines(content: Segment[]): Segment[][] {
  const lines: Segment[][] = [[]]
  for (const segment of content) {
    if (segment.type !== 'text') {
      lines[lines.length - 1].push(segment)
      continue
    }
    segment.text.split(/\r?\n/).forEach((part, index) => {
      if (index > 0) lines.push([])
      if (part) lines[lines.length - 1].push({ type: 'text', text: part })
    })
  }
  return lines
}

function indentOf(text: string): number {
  let width = 0
  for (const c of text) {
    if (c === '\t') width += 4
    else if (c === ' ' || c === '　') width += 1
    else break
  }
  return width
}

/** 內容依行轉成分支：每行一個節點，縮排較深的行成為上一行的子節點，空行略過 */
export function outlineTrees(content: Segment[]): ClipNode[] {
  const roots: ClipNode[] = []
  const stack: { indent: number; node: ClipNode }[] = []
  for (const line of splitLines(content)) {
    const first = line[0]
    const indent = first?.type === 'text' ? indentOf(first.text) : 0
    const trimmed = normalizeContent(
      line.map((segment, i) => {
        if (segment.type !== 'text') return segment
        let text = segment.text
        if (i === 0) text = text.trimStart()
        if (i === line.length - 1) text = text.trimEnd()
        return { type: 'text', text }
      }),
    )
    if (trimmed.length === 0) continue
    const node: ClipNode = { content: trimmed, style: {}, collapsed: false, children: [] }
    while (stack.length > 0 && stack[stack.length - 1].indent >= indent) stack.pop()
    if (stack.length > 0) stack[stack.length - 1].node.children.push(node)
    else roots.push(node)
    stack.push({ indent, node })
  }
  return roots
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

export function isSegment(value: unknown): value is Segment {
  if (!isObject(value)) return false
  switch (value.type) {
    case 'text':
      return typeof value.text === 'string'
    case 'formula':
      return typeof value.latex === 'string'
    case 'image':
      return typeof value.assetId === 'string' && typeof value.width === 'number' && typeof value.height === 'number'
    default:
      return false
  }
}

function isClipNode(value: unknown): value is ClipNode {
  const stack = [value]
  while (stack.length > 0) {
    const item = stack.pop()
    if (
      !isObject(item) ||
      !Array.isArray(item.content) ||
      !item.content.every(isSegment) ||
      !isObject(item.style) ||
      typeof item.collapsed !== 'boolean' ||
      !Array.isArray(item.children)
    ) {
      return false
    }
    for (const child of item.children) stack.push(child)
  }
  return true
}

export function encodePayload(payload: ClipPayload): string {
  return JSON.stringify({ app: 'mind-tool', version: 1, ...payload })
}

/** 解析本工具剪貼簿格式；格式不符時回傳 null */
export function decodePayload(json: string): ClipPayload | null {
  let value: unknown
  try {
    value = JSON.parse(json)
  } catch {
    return null
  }
  if (!isObject(value) || value.app !== 'mind-tool' || value.version !== 1 || typeof value.fileId !== 'string') {
    return null
  }
  if (value.kind === 'nodes' && Array.isArray(value.trees) && value.trees.every(isClipNode)) {
    return { kind: 'nodes', fileId: value.fileId, trees: value.trees }
  }
  if (value.kind === 'content' && Array.isArray(value.content) && value.content.every(isSegment)) {
    return { kind: 'content', fileId: value.fileId, content: value.content }
  }
  return null
}
