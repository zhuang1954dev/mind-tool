const PATH =
  'M3 26.5C7.5 24 11.5 23 15.6 23 M13.2 24.6C18 22.4 23.5 23.4 29 26.5 ' +
  'M15.6 23C16.8 20.4 14.4 18.4 15.1 15.4 15.7 12.8 17.6 10.6 20 8.8 ' +
  'M15.2 16.6C13 15.4 10.8 14.4 8.4 13.6 ' +
  'M15.6 13.8C14.6 8.4 18.2 4.8 25 3.6 25.4 9.6 22 12.8 17 13.6 ' +
  'M14.6 16.4C13.2 11.8 9.6 10.2 5 11.4 7 15.2 10.4 17 13.6 16.8'

/** Sprout logo：線稿芽，主色 */
export function Logo({ size = 20 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="flex-none text-accent"
    >
      <path d={PATH} />
    </svg>
  )
}
