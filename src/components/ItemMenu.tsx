import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { Icon } from './Icon'

export interface MenuItem {
  label: string
  run: () => void
  disabled?: boolean
  danger?: boolean
}

/** 「⋯」按鈕與下拉選單；點選單外或按 Esc 關閉 */
export function ItemMenu({ label, items }: { label: string; items: MenuItem[] }) {
  const button = useRef<HTMLButtonElement>(null)
  const [position, setPosition] = useState<CSSProperties | null>(null)

  useEffect(() => {
    if (!position) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopImmediatePropagation()
      setPosition(null)
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [position])

  const open = () => {
    const rect = button.current!.getBoundingClientRect()
    const below = rect.bottom + 200 < window.innerHeight
    setPosition({
      right: Math.max(8, window.innerWidth - rect.right),
      ...(below ? { top: rect.bottom + 4 } : { bottom: window.innerHeight - rect.top + 4 }),
    })
  }

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={position !== null}
        className="flex size-8 flex-none cursor-pointer items-center justify-center rounded-lg border-none bg-transparent p-0 text-subtle hover:bg-sidebar-active mobile:size-10"
        onClick={(e) => {
          e.stopPropagation()
          if (position) setPosition(null)
          else open()
        }}
      >
        <Icon name="more" />
      </button>
      {position && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={(e) => {
              e.stopPropagation()
              setPosition(null)
            }}
          />
          <div
            role="menu"
            aria-label={label}
            className="fixed z-41 flex min-w-40 flex-col rounded-lg border border-line-soft bg-white p-1 shadow-panel"
            style={position}
          >
            {items.map((item) => (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                className={`flex h-9 cursor-pointer items-center rounded-md border-none bg-transparent px-3 text-left font-inherit text-14 hover:enabled:bg-hover disabled:cursor-default disabled:text-faint mobile:h-11 mobile:text-15 ${
                  item.danger ? 'text-danger' : 'text-ink'
                }`}
                onClick={(e) => {
                  e.stopPropagation()
                  setPosition(null)
                  item.run()
                }}
              >
                {item.label}
              </button>
            ))}
          </div>
        </>
      )}
    </>
  )
}
