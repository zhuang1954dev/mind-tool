import { plainText } from '../core/content'
import type { MindFile } from '../core/model'
import { formulaToText } from '../core/plainTextFormula'

const INDENT = '  '

/** 匯出為縮排的 - 清單：公式寫成 $...$、文字中的 $ 寫成 \$，圖片略過，節點內換行改為空白 */
export function toMarkdown(file: MindFile): string {
  const lines: string[] = []
  const walk = (id: string, depth: number) => {
    const node = file.nodes[id]
    const content = node.content.filter((segment) => segment.type !== 'image')
    const text = plainText(formulaToText(content, true)).replace(/\s*\n\s*/g, ' ').trim()
    lines.push(`${INDENT.repeat(depth)}- ${text}`.trimEnd())
    node.children.forEach((child) => walk(child, depth + 1))
  }
  walk(file.rootId, 0)
  return lines.join('\n') + '\n'
}
