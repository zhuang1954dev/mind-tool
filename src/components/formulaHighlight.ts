import { inlineMarkers } from '../core/inlineMarks'
import { formulaRanges } from '../core/plainTextFormula'

const NAME = 'mind-formula-source'
const MARKER_NAME = 'mind-inline-marker'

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

function toRange(run: Run, [start, end]: [number, number]): Range {
  const range = document.createRange()
  range.setStart(...boundary(run, start, false))
  range.setEnd(...boundary(run, end, true))
  return range
}

/** 公式以外的文字中，行內格式記號的範圍（格式不跨公式） */
function markerRanges(text: string, formulas: [number, number][]): [number, number][] {
  const result: [number, number][] = []
  let from = 0
  for (const [start, end] of [...formulas, [text.length, text.length] as [number, number]]) {
    const piece = text.slice(from, start)
    for (const [a, b] of inlineMarkers(piece)) result.push([from + a, from + b])
    from = end
  }
  return result
}

/** 正在標示的編輯器（節點與編輯面板可能同時開著） */
const roots = new Set<HTMLElement>()

function refresh() {
  const formulas: Range[] = []
  const markers: Range[] = []
  for (const root of roots) {
    if (!root.isConnected) {
      roots.delete(root)
      continue
    }
    for (const run of textRuns(root)) {
      const ranges = formulaRanges(run.text)
      formulas.push(...ranges.map((range) => toRange(run, range)))
      markers.push(...markerRanges(run.text, ranges).map((range) => toRange(run, range)))
    }
  }
  CSS.highlights.set(NAME, new Highlight(...formulas))
  CSS.highlights.set(MARKER_NAME, new Highlight(...markers))
}

/** 標示編輯器中會轉為公式的 $...$ 文字，以及行內格式的記號 */
export function highlightFormulas(root: HTMLElement) {
  if (!supported()) return
  roots.add(root)
  refresh()
}

/** 停止標示該編輯器；沒有指定時全部清除 */
export function clearFormulaHighlight(root?: HTMLElement) {
  if (!supported()) return
  if (root) roots.delete(root)
  else roots.clear()
  if (roots.size > 0) {
    refresh()
    return
  }
  CSS.highlights.delete(NAME)
  CSS.highlights.delete(MARKER_NAME)
}
