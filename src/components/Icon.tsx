const PATHS = {
  sidebar: 'M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z M9 5v14',
  plus: 'M12 5v14 M5 12h14',
  import: 'M12 15V4 M8 8l4-4 4 4 M4 15v5h16v-5',
  canvas: 'M12 3l9 5-9 5-9-5z M3 13l9 5 9-5',
  file: 'M6 3h8l4 4v14H6z M14 3v4h4',
  more: 'M5 12h.01 M12 12h.01 M19 12h.01',
  menu: 'M4 6h16 M4 12h16 M4 18h16',
} as const

export type IconName = keyof typeof PATHS

/** 線條圖示，顏色跟隨文字 */
export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={name === 'more' ? 2.6 : 1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="flex-none"
    >
      <path d={PATHS[name]} />
    </svg>
  )
}
