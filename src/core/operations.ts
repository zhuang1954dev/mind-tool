import { contentEquals, normalizeContent, textContent } from './content'
import { createId } from './id'
import type { Layout, MindFile, MindNode, NodeStyle, Segment } from './model'

export interface AddResult {
  file: MindFile
  nodeId: string | null
}

function newNode(parentId: string | null, content: Segment[], now: number): MindNode {
  return {
    id: createId(),
    parentId,
    children: [],
    content,
    collapsed: false,
    style: {},
    updatedAt: now,
  }
}

function withNodes(
  file: MindFile,
  nodes: Record<string, MindNode>,
  now: number,
): MindFile {
  return { ...file, nodes, updatedAt: now }
}

function isDescendantOrSelf(file: MindFile, nodeId: string, ancestorId: string): boolean {
  let current: string | null = nodeId
  while (current !== null) {
    if (current === ancestorId) return true
    current = file.nodes[current]?.parentId ?? null
  }
  return false
}

function insertChild(
  file: MindFile,
  parentId: string,
  index: number,
  now: number,
): AddResult {
  const parent = file.nodes[parentId]
  const child = newNode(parentId, [], now)
  const children = [...parent.children]
  children.splice(index, 0, child.id)
  const nodes = {
    ...file.nodes,
    [parentId]: { ...parent, children, updatedAt: now },
    [child.id]: child,
  }
  return { file: withNodes(file, nodes, now), nodeId: child.id }
}

export function createFile(title: string, now: number = Date.now()): MindFile {
  const root = newNode(null, textContent(title), now)
  return {
    id: createId(),
    title,
    rootId: root.id,
    nodes: { [root.id]: root },
    layout: 'mindmap',
    createdAt: now,
    updatedAt: now,
  }
}

export function addChild(
  file: MindFile,
  parentId: string,
  now: number = Date.now(),
): AddResult {
  const parent = file.nodes[parentId]
  if (!parent) return { file, nodeId: null }
  return insertChild(file, parentId, parent.children.length, now)
}

export function addSibling(
  file: MindFile,
  nodeId: string,
  now: number = Date.now(),
): AddResult {
  const node = file.nodes[nodeId]
  if (!node || node.parentId === null) return { file, nodeId: null }
  const index = file.nodes[node.parentId].children.indexOf(nodeId) + 1
  return insertChild(file, node.parentId, index, now)
}

export function deleteNode(
  file: MindFile,
  nodeId: string,
  now: number = Date.now(),
): MindFile {
  const node = file.nodes[nodeId]
  if (!node || node.parentId === null) return file
  const nodes = { ...file.nodes }
  const stack = [nodeId]
  while (stack.length > 0) {
    const id = stack.pop()!
    stack.push(...nodes[id].children)
    delete nodes[id]
  }
  const parent = file.nodes[node.parentId]
  nodes[parent.id] = {
    ...parent,
    children: parent.children.filter((id) => id !== nodeId),
    updatedAt: now,
  }
  return withNodes(file, nodes, now)
}

export function updateContent(
  file: MindFile,
  nodeId: string,
  content: Segment[],
  now: number = Date.now(),
): MindFile {
  const node = file.nodes[nodeId]
  const next = normalizeContent(content)
  if (!node || contentEquals(node.content, next)) return file
  return withNodes(file, { ...file.nodes, [nodeId]: { ...node, content: next, updatedAt: now } }, now)
}

export function moveNode(
  file: MindFile,
  nodeId: string,
  newParentId: string,
  index: number,
  now: number = Date.now(),
): MindFile {
  const node = file.nodes[nodeId]
  const newParent = file.nodes[newParentId]
  if (!node || !newParent || node.parentId === null) return file
  if (isDescendantOrSelf(file, newParentId, nodeId)) return file

  const oldParent = file.nodes[node.parentId]
  const remaining = oldParent.children.filter((id) => id !== nodeId)
  const target = node.parentId === newParentId ? remaining : [...newParent.children]
  const clamped = Math.max(0, Math.min(index, target.length))
  if (node.parentId === newParentId && oldParent.children.indexOf(nodeId) === clamped) {
    return file
  }
  const children = [...target]
  children.splice(clamped, 0, nodeId)

  const nodes = { ...file.nodes }
  if (node.parentId !== newParentId) {
    nodes[oldParent.id] = { ...oldParent, children: remaining, updatedAt: now }
  }
  nodes[newParentId] = { ...newParent, children, updatedAt: now }
  nodes[nodeId] = { ...node, parentId: newParentId, updatedAt: now }
  return withNodes(file, nodes, now)
}

export function setCollapsed(
  file: MindFile,
  nodeId: string,
  collapsed: boolean,
  now: number = Date.now(),
): MindFile {
  const node = file.nodes[nodeId]
  if (!node || node.collapsed === collapsed) return file
  return withNodes(
    file,
    { ...file.nodes, [nodeId]: { ...node, collapsed, updatedAt: now } },
    now,
  )
}

/** 全部收合時的目標：非根節點且有子節點；全部展開時的目標：所有節點 */
function collapseTarget(node: MindNode, collapsed: boolean): boolean {
  return collapsed ? node.parentId !== null && node.children.length > 0 : false
}

export function canSetAllCollapsed(file: MindFile, collapsed: boolean): boolean {
  return Object.values(file.nodes).some((node) => node.collapsed !== collapseTarget(node, collapsed))
}

/** 全部收合（保留根節點與第一層）或全部展開 */
export function setAllCollapsed(file: MindFile, collapsed: boolean, now: number = Date.now()): MindFile {
  if (!canSetAllCollapsed(file, collapsed)) return file
  const nodes: Record<string, MindNode> = {}
  for (const node of Object.values(file.nodes)) {
    const target = collapseTarget(node, collapsed)
    nodes[node.id] = node.collapsed === target ? node : { ...node, collapsed: target, updatedAt: now }
  }
  return withNodes(file, nodes, now)
}

export function renameFile(file: MindFile, title: string, now: number = Date.now()): MindFile {
  if (file.title === title) return file
  return { ...file, title, updatedAt: now }
}

export function setLayout(file: MindFile, layout: Layout, now: number = Date.now()): MindFile {
  if (file.layout === layout) return file
  return { ...file, layout, updatedAt: now }
}

/** 套用樣式；值為 undefined 的欄位還原為預設 */
export function setStyle(
  file: MindFile,
  nodeId: string,
  patch: Partial<NodeStyle>,
  now: number = Date.now(),
): MindFile {
  const node = file.nodes[nodeId]
  if (!node) return file
  const style: Record<string, unknown> = { ...node.style }
  let changed = false
  for (const [key, value] of Object.entries(patch)) {
    if (style[key] === value) continue
    changed = true
    if (value === undefined) delete style[key]
    else style[key] = value
  }
  if (!changed) return file
  return withNodes(
    file,
    { ...file.nodes, [nodeId]: { ...node, style: style as NodeStyle, updatedAt: now } },
    now,
  )
}
