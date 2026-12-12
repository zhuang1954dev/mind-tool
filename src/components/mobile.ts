/** 手機版面（與 index.css 的 mobile variant 相同） */
export const MOBILE_QUERY = '(max-width: 640px)'

export const isMobile = () => window.matchMedia(MOBILE_QUERY).matches
