import { formulaRanges } from '../core/plainTextFormula'

const NAME = 'mind-formula-source'

const supported = () => typeof Highlight !== 'undefined' && 'highlights' in CSS

interface Run {
  text: string
  /** 每個文字節點在 text 中的起點 */
  parts: { node: Text; start: number }[]
}

/** 依圖片切成連續的文字段（換行算一個字），公式不會跨過圖片 */
function textRuns(root: HTMLElement): Run[] {
  const runs: Run[] = []
  let run: Run = { text: '', parts: [] }
  const breakRun = () => {
    if (run.parts.length > 0) runs.push(run)
    run = { text: '', parts: [] }
  }
  const walk = (node: Node) => {
    if (node instanceof Text) {
      run.parts.push({ node, start: run.text.length })
      run.text += node.data
    } else if (node instanceof HTMLElement) {
      if (node.dataset.assetId !== undefined) breakRun()
      else if (node.tagName === 'BR') run.text += '\n'
      else node.childNodes.forEach(walk)
    }
  }
  root.childNodes.forEach(walk)
  breakRun()
  return runs
}

function boundary(run: Run, index: number, end: boolean): [Text, number] {
  const part = run.parts.findLast(({ node, start }) =>
    end ? start < index && index <= start + node.data.length : start <= index && index < start + node.data.length,
  )!
  return [part.node, index - part.start]
}

/** 標示編輯器中會轉為公式的 $...$ 文字 */
export function highlightFormulas(root: HTMLElement) {
  if (!supported()) return
  const ranges = textRuns(root).flatMap((run) =>
    formulaRanges(run.text).map(([start, end]) => {
      const range = document.createRange()
      range.setStart(...boundary(run, start, false))
      range.setEnd(...boundary(run, end, true))
      return range
    }),
  )
  CSS.highlights.set(NAME, new Highlight(...ranges))
}

export function clearFormulaHighlight() {
  if (supported()) CSS.highlights.delete(NAME)
}
