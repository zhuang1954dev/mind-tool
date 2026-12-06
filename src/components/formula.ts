import katex from 'katex'
import 'katex/dist/katex.min.css'
import type { Size } from '../core/layout'

export function renderFormula(formula: string): string {
  return katex.renderToString(formula, { throwOnError: false, displayMode: true, output: 'html' })
}

const cache = new Map<string, Size>()
let probe: HTMLDivElement | null = null

/** 以隱藏元素量測公式實際大小；KaTeX 字型載入後需呼叫 clearFormulaCache */
export function measureFormula(formula: string, fontSize: number): Size {
  const key = `${fontSize}|${formula}`
  const cached = cache.get(key)
  if (cached) return cached
  if (!probe) {
    probe = document.createElement('div')
    probe.className = 'mind-formula'
    probe.style.cssText = 'position:absolute;left:-10000px;top:0;visibility:hidden;display:inline-block'
    document.body.appendChild(probe)
  }
  probe.style.fontSize = `${fontSize}px`
  probe.innerHTML = renderFormula(formula)
  const rect = probe.getBoundingClientRect()
  const size = { width: Math.ceil(rect.width), height: Math.ceil(rect.height) }
  cache.set(key, size)
  return size
}

export function clearFormulaCache() {
  cache.clear()
}
