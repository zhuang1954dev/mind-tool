import { createId } from './id'
import type { Layout, MindFile, MindNode, NodeImage, NodeStyle } from './model'

export interface AddResult {
  file: MindFile
  nodeId: string | null
}

function newNode(parentId: string | null, text: string, now: number): MindNode {
  return {
    id: createId(),
    parentId,
    children: [],
    text,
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
  const child = newNode(parentId, '', now)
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
  const root = newNode(null, title, now)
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

export function updateText(
  file: MindFile,
  nodeId: string,
  text: string,
  now: number = Date.now(),
): MindFile {
  const node = file.nodes[nodeId]
  if (!node || node.text === text) return file
  return withNodes(file, { ...file.nodes, [nodeId]: { ...node, text, updatedAt: now } }, now)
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

/** 設定公式；空白時移除公式 */
export function setFormula(
  file: MindFile,
  nodeId: string,
  formula: string,
  now: number = Date.now(),
): MindFile {
  const node = file.nodes[nodeId]
  const value = formula.trim()
  if (!node || (node.formula ?? '') === value) return file
  const next: MindNode = { ...node, updatedAt: now }
  if (value) next.formula = value
  else delete next.formula
  return withNodes(file, { ...file.nodes, [nodeId]: next }, now)
}

/** 設定圖片；undefined 時移除圖片 */
export function setImage(
  file: MindFile,
  nodeId: string,
  image: NodeImage | undefined,
  now: number = Date.now(),
): MindFile {
  const node = file.nodes[nodeId]
  if (!node) return file
  const current = node.image
  if (
    current === image ||
    (current &&
      image &&
      current.assetId === image.assetId &&
      current.width === image.width &&
      current.height === image.height)
  )
    return file
  const next: MindNode = { ...node, updatedAt: now }
  if (image) next.image = { ...image }
  else delete next.image
  return withNodes(file, { ...file.nodes, [nodeId]: next }, now)
}
