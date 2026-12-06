/** 編輯中的節點編輯器，供工具列與畫布結束編輯 */
export interface ActiveEditor {
  commit(): void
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
