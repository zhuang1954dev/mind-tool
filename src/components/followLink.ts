import { parseCanvasLink } from '../core/linkSyntax'
import type { EditorStore, GoToResult } from '../store/editorStore'
import { showToast } from './toast'

/** 點連結或圖片後等這麼久沒有第二下才跳轉或預覽（第二下為雙擊編輯） */
export const PREVIEW_DELAY_MS = 450

const GO_TO_MESSAGES: Partial<Record<GoToResult, string>> = {
  'missing-canvas': '連結的畫布已刪除',
  'missing-node': '連結的節點已刪除',
}

/** 開啟連結：畫布連結在本工具中跳轉，其他網址開新分頁 */
export function followLink(store: EditorStore, href: string) {
  const target = parseCanvasLink(href)
  if (!target) {
    window.open(href, '_blank', 'noopener,noreferrer')
    return
  }
  const message = GO_TO_MESSAGES[store.goTo(target)]
  if (message) showToast(message)
}
