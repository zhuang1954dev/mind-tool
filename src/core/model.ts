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

/** 一張獨立的心智圖 */
export interface Canvas {
  id: string
  title: string
  rootId: string
  nodes: Record<string, MindNode>
  layout: Layout
  updatedAt: number
}

/** 一個檔案有一個以上的畫布，陣列順序即分頁順序 */
export interface MindFile {
  id: string
  title: string
  canvases: Canvas[]
  createdAt: number
  updatedAt: number
}
