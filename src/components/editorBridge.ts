import type { IndentDirection } from '../core/lineIndent'

/** 編輯中的節點編輯器，供工具列與畫布結束編輯或調整縮排 */
export interface ActiveEditor {
  commit(): void
  indent(direction: IndentDirection): void
  openLink(): void
}

let active: ActiveEditor | null = null

export function registerEditor(editor: ActiveEditor): () => void {
  active = editor
  return () => {
    if (active === editor) active = null
  }
}

export function commitEditing() {
  active?.commit()
}

export function indentEditing(direction: IndentDirection) {
  active?.indent(direction)
}

export function openLinkEditing() {
  active?.openLink()
}
