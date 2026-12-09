import { SAFE_LINK, inlineMarkers } from './inlineMarks'

/** 文字中的一個 [名稱](網址) 連結；start／end 為整段語法的範圍，label 為原始文字（含跳脫字元） */
export interface LinkAt {
  start: number
  end: number
  label: string
  url: string
}

const ACCEPTED_SCHEME = /^(https?:\/\/|mailto:)/i
/** 其他網址開頭（冒號後接數字視為主機的 port，不算開頭） */
const OTHER_SCHEME = /^[a-z][a-z0-9+.-]*:(?!\d)/i
/** 只跳脫解析需要的字元；[ 與 ( 不跳脫，避免 \[ \( 被當成公式 */
const LABEL_SPECIAL = /[\\*~`\]]/g
const LABEL_ESCAPED = /\\([\\*~`[\]()])/g

/** 範圍 [from, to] 所在的連結；游標剛好在連結前後邊界上不算 */
export function findLinkAt(text: string, from: number, to: number): LinkAt | null {
  const markers = inlineMarkers(text)
  for (let i = 0; i < markers.length; i++) {
    const [open, openEnd] = markers[i]
    if (text[open] !== '[' || openEnd !== open + 1) continue
    const close = markers.slice(i + 1).find(([at]) => text[at] === ']' && text[at + 1] === '(')
    if (!close) continue
    const [labelEnd, end] = close
    const onEdge = from === to && (from === open || from === end)
    if (from >= open && to <= end && !onEdge) {
      return { start: open, end, label: text.slice(open + 1, labelEnd), url: text.slice(labelEnd + 2, end - 1) }
    }
  }
  return null
}

/** 網址沒有開頭時補 https://；只接受 http、https、mailto，空白與括號編碼；不合法時回傳 null */
export function normalizeUrl(input: string): string | null {
  const trimmed = input.trim()
  if (!trimmed) return null
  let url: string
  if (ACCEPTED_SCHEME.test(trimmed)) {
    url = trimmed.replace(ACCEPTED_SCHEME, (scheme) => scheme.toLowerCase())
  } else if (OTHER_SCHEME.test(trimmed)) {
    return null
  } else {
    url = `https://${trimmed}`
  }
  url = url.replace(/\s+/g, '%20').replaceAll('(', '%28').replaceAll(')', '%29')
  return SAFE_LINK.test(url) ? url : null
}

/** 名稱中的記號字元加跳脫，換行改為空白 */
export function escapeLinkLabel(label: string): string {
  return label.replace(/\s*\n\s*/g, ' ').replace(LABEL_SPECIAL, '\\$&')
}

export function unescapeLinkLabel(label: string): string {
  return label.replace(LABEL_ESCAPED, '$1')
}

/** 產生 [名稱](網址)；名稱留空時以網址為名稱；url 須為 normalizeUrl 的結果 */
export function formatLink(label: string, url: string): string {
  return `[${escapeLinkLabel(label.trim() || url)}](${url})`
}
