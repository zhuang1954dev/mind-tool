/** 下載檔名：去掉檔名不能用的字元 */
export function exportFileName(title: string, extension: string): string {
  const name = title.replace(/[\\/:*?"<>|]/g, '_').trim()
  return `${name || '未命名'}.${extension}`
}
