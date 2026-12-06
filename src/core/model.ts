export type Layout = 'mindmap' | 'logic'

export type NodeShape = 'rounded' | 'rect' | 'ellipse' | 'underline'

export interface NodeStyle {
  background?: string
  color?: string
  fontSize?: number
  shape?: NodeShape
}

export interface NodeImage {
  assetId: string
  width: number
  height: number
}

export interface MindNode {
  id: string
  parentId: string | null
  children: string[]
  text: string
  collapsed: boolean
  style: NodeStyle
  formula?: string
  image?: NodeImage
  updatedAt: number
}

export interface MindFile {
  id: string
  title: string
  rootId: string
  nodes: Record<string, MindNode>
  layout: Layout
  createdAt: number
  updatedAt: number
}
