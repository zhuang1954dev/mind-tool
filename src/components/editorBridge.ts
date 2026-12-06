/** 編輯中的節點編輯器，供工具列與面板操作 */
export interface ActiveEditor {
  commit(): void
  /** 在記住的游標位置插入公式 */
  insertFormula(latex: string): void
  /** 面板關閉後回到編輯器，恢復游標 */
  resume(): void
}

/** 修改編輯器中既有的公式；latex 空白時刪除 */
export interface FormulaEdit {
  latex: string
  apply(latex: string): void
}

let active: ActiveEditor | null = null
let formulaListener: ((edit: FormulaEdit) => void) | null = null

export function registerEditor(editor: ActiveEditor): () => void {
  active = editor
  return () => {
    if (active === editor) active = null
  }
}

export function activeEditor(): ActiveEditor | null {
  return active
}

export function commitEditing() {
  active?.commit()
}

export function onEditFormula(listener: (edit: FormulaEdit) => void): () => void {
  formulaListener = listener
  return () => {
    if (formulaListener === listener) formulaListener = null
  }
}

export function editFormula(edit: FormulaEdit) {
  formulaListener?.(edit)
}
