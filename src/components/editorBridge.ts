import type { IndentDirection } from '../core/lineIndent'
import type { Segment } from '../core/model'
import type { ShortcutAction } from '../core/shortcuts'

/** 可以輸入的編輯器（節點或編輯面板）；縮排、連結、行內格式與插入作用在最後取得焦點的那一個 */
export interface InputEditor {
  indent(direction: IndentDirection): void
  openLink(): void
  wrap?(marker: string): void
  insertContent?(content: Segment[]): void
  focus?(): void
}

/** 編輯中的節點編輯器，供工具列、畫布與編輯面板結束編輯或執行編輯中的動作 */
export interface ActiveEditor extends InputEditor {
  commit(): void
  /** 執行快捷鍵設定「編輯中」情境的動作（例如結束編輯後新增子節點） */
  run?(action: ShortcutAction): void
}

let active: ActiveEditor | null = null
let focused: InputEditor | null = null

export function registerEditor(editor: ActiveEditor): () => void {
  active = editor
  focused = null
  return () => {
    if (active === editor) active = null
  }
}

/** 編輯器取得焦點時呼叫；回傳的函式在卸載時解除 */
export function focusEditor(editor: InputEditor): () => void {
  focused = editor
  return () => {
    if (focused === editor) focused = null
  }
}

/** 最後取得焦點的編輯器；沒有時為節點編輯器 */
export function inputEditor(): InputEditor | null {
  return focused ?? active
}

export function commitEditing() {
  active?.commit()
}

export function runEditingAction(action: ShortcutAction) {
  active?.run?.(action)
}

export function indentEditing(direction: IndentDirection) {
  inputEditor()?.indent(direction)
}

export function openLinkEditing() {
  inputEditor()?.openLink()
}

/** 編輯中的內容：節點與編輯面板輸入時互相同步；source 為送出的編輯器 */
type DraftListener = (content: Segment[], source: object) => void

const draftListeners = new Set<DraftListener>()
let draft: Segment[] | null = null

export function publishDraft(content: Segment[], source: object) {
  draft = content
  draftListeners.forEach((listener) => listener(content, source))
}

export function subscribeDraft(listener: DraftListener): () => void {
  draftListeners.add(listener)
  return () => draftListeners.delete(listener)
}

/** 目前編輯中的內容；沒有編輯時為 null */
export function currentDraft(): Segment[] | null {
  return active ? draft : null
}

/** 焦點移到的位置是否在編輯面板內（不算結束編輯） */
export function isInEditPanel(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest('[data-panel="edit"]') !== null
}

/** 焦點在 container 內時移回節點編輯器（例如要隱藏面板的輸入區時），不結束編輯 */
export function focusNodeEditor(container: Element | null) {
  if (container?.contains(document.activeElement)) document.querySelector<HTMLElement>('.mind-editor')?.focus({ preventScroll: true })
}
