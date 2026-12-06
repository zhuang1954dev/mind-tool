import katex from 'katex'
import 'katex/dist/katex.min.css'

/** 行內公式 HTML；語法錯誤時以紅字顯示原始碼 */
export function renderFormula(latex: string): string {
  return katex.renderToString(latex, { throwOnError: false, displayMode: false, output: 'html' })
}
