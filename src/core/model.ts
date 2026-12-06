export type Layout = 'mindmap' | 'logic'

export type NodeShape = 'rounded' | 'rect' | 'ellipse' | 'underline'

export interface NodeStyle {
  background?: string
  color?: string
  fontSize?: number
  shape?: NodeShape
}

export interface TextSegment {
  type: 'text'
  /** 可含換行 */
  text: string
}

export interface FormulaSegment {
  type: 'formula'
  latex: string
}

export interface ImageSegment {
  type: 'image'
  assetId: string
  width: number
  height: number
}

/** 節點內容片段，依序行內排列 */
export type Segment = TextSegment | FormulaSegment | ImageSegment

export interface MindNode {
  id: string
  parentId: string | null
  children: string[]
  content: Segment[]
  collapsed: boolean
  style: NodeStyle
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
