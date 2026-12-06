import { useEffect } from 'react'

export function useVisualViewport() {
  useEffect(() => {
    const visual = window.visualViewport
    if (!visual) return
    const root = document.documentElement
    const update = () => {
      root.style.setProperty('--app-height', `${visual.height}px`)
      root.style.setProperty('--app-top', `${visual.offsetTop}px`)
    }
    update()
    visual.addEventListener('resize', update)
    visual.addEventListener('scroll', update)
    return () => {
      visual.removeEventListener('resize', update)
      visual.removeEventListener('scroll', update)
    }
  }, [])
}
