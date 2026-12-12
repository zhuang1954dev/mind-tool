import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { createId } from '../core/id'
import { fileWithinLimit, NODE_LIMIT_TEXT } from '../core/nodeLimit'
import type { EditorStore } from '../store/editorStore'
import { currentCanvas, currentFile } from '../store/editorStore'
import type { FileSession } from '../store/fileSession'
import { useEditorState } from '../store/useEditor'
import type { FileSummary } from '../storage/storage'
import { downloadBlob } from '../export/download'
import { exportFileName } from '../export/fileName'
import { buildExport, dataUrlToBlob, parseExport, prepareImport } from '../export/jsonFile'
import { addCanvas, deleteCanvas, renameCanvas, switchCanvas } from './canvasActions'
import { commitEditing } from './editorBridge'
import { TIME_FORMAT } from './fileTime'
import { Icon } from './Icon'
import { Logo } from './Logo'
import type { IconName } from './Icon'
import { ItemMenu } from './ItemMenu'
import { showToast } from './toast'

/** 背景同步可能新增或刪除其他檔案，側欄開著時定期重新讀取清單 */
const LIST_REFRESH_INTERVAL = 10_000

const rowClass = (current: boolean) =>
  `box-border flex min-h-9 w-full items-center gap-1 rounded-lg pl-2.5 mobile:min-h-11 ${
    current ? 'bg-sidebar-active font-semibold' : 'hover:bg-sidebar-hover'
  }`
const rowButton =
  'flex min-w-0 flex-1 cursor-pointer flex-col items-start justify-center self-stretch border-none bg-transparent p-0 text-left font-inherit text-14 text-ink mobile:text-15'
const actionButton =
  'flex min-h-9 w-full cursor-pointer items-center gap-2.5 rounded-lg border-none bg-transparent px-2.5 text-left font-inherit text-14 text-ink hover:bg-sidebar-hover mobile:min-h-11 mobile:text-15'
const railButton =
  'flex size-9 cursor-pointer items-center justify-center rounded-lg border-none bg-transparent p-0 text-ink-soft hover:bg-sidebar-hover'
const sectionLabel = 'mt-3.5 mb-1 truncate px-2.5 text-12 text-subtle'

interface Props {
  store: EditorStore
  session: FileSession
  account: string
  collapsed: boolean
  onToggleCollapsed: () => void
  /** 手機抽屜是否開啟 */
  drawerOpen: boolean
  onCloseDrawer: () => void
  onOpenMarkdown: () => void
  onOpenShortcuts: () => void
  onOpenPalette: () => void
  /** 帳號選單最後一項：登入時為登出，免登入時為使用 Google 登入 */
  accountAction: { label: string; run: () => void }
}

/** 左側欄：檔案、畫布與帳號；桌面可收合，手機為抽屜 */
export function Sidebar(props: Props) {
  const { store, session, account, collapsed, onToggleCollapsed, drawerOpen, onCloseDrawer, onOpenMarkdown, onOpenShortcuts, onOpenPalette, accountAction } =
    props
  const state = useEditorState(store)
  const file = currentFile(state)
  const canvas = currentCanvas(state)
  const [files, setFiles] = useState<FileSummary[]>([])
  const importInput = useRef<HTMLInputElement>(null)

  const refresh = useCallback(async () => {
    await session.flush()
    setFiles(await session.list())
  }, [session])

  useEffect(() => {
    let active = true
    const load = () =>
      void session
        .flush()
        .then(() => session.list())
        .then((list) => active && setFiles(list))
    load()
    const timer = setInterval(load, LIST_REFRESH_INTERVAL)
    return () => {
      active = false
      clearInterval(timer)
    }
  }, [session, file.id, file.title, drawerOpen])

  useEffect(() => {
    if (!drawerOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopImmediatePropagation()
      onCloseDrawer()
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [drawerOpen, onCloseDrawer])

  /** 操作完成後關閉手機抽屜 */
  const done = (action: () => unknown) => async () => {
    commitEditing()
    await action()
    onCloseDrawer()
  }

  const exportJson = async (id: string) => {
    commitEditing()
    if (id !== file.id) await session.open(id)
    try {
      const current = currentFile(store.getState())
      const data = await buildExport(current, session.loadImage)
      downloadBlob(exportFileName(current.title, 'json'), new Blob([JSON.stringify(data)], { type: 'application/json' }))
    } catch {
      showToast('匯出失敗，請再試一次。')
    }
  }

  const importJson = async (picked: File | undefined) => {
    if (!picked) return
    const data = parseExport(await picked.text())
    if (!data) {
      showToast('無法匯入：檔案格式不正確')
      return
    }
    if (!fileWithinLimit(data.file)) {
      showToast(`無法匯入：${NODE_LIMIT_TEXT}`)
      return
    }
    try {
      const { file: imported, assets } = prepareImport(data, createId)
      await session.importFile(
        imported,
        assets.map(({ id, dataUrl }) => ({ id, blob: dataUrlToBlob(dataUrl) })),
      )
      onCloseDrawer()
    } catch {
      showToast('匯入失敗，請再試一次。')
    }
  }

  const renameFile = async (item: FileSummary) => {
    commitEditing()
    const title = window.prompt('檔案名稱', item.title)?.trim()
    if (!title) return
    await session.rename(item.id, title)
    await refresh()
  }

  const removeFile = async (item: FileSummary) => {
    commitEditing()
    if (!window.confirm(`刪除「${item.title}」？刪除後無法復原。`)) return
    await session.remove(item.id)
    await refresh()
  }

  const avatar = (
    <span className="flex size-7.5 flex-none items-center justify-center rounded-full bg-accent text-13 text-white">
      {account.slice(0, 1).toUpperCase()}
    </span>
  )

  if (collapsed && !drawerOpen) {
    const rail = (icon: IconName, label: string, run: () => void) => (
      <button type="button" className={railButton} aria-label={label} title={label} onClick={run}>
        <Icon name={icon} />
      </button>
    )
    return (
      <nav
        aria-label="檔案與畫布"
        className="flex w-14 flex-none flex-col items-center gap-1.5 border-r border-r-line-soft bg-sidebar py-3 mobile:hidden"
      >
        {rail('sidebar', '展開側欄', onToggleCollapsed)}
        {rail('plus', '新增檔案', () => void done(session.create)())}
        {rail('canvas', '畫布', onToggleCollapsed)}
        {rail('file', '檔案', onToggleCollapsed)}
        <span className="mt-auto" title={account}>
          {avatar}
        </span>
      </nav>
    )
  }

  const section = (title: string, children: ReactNode) => (
    <>
      <div className={sectionLabel}>{title}</div>
      {children}
    </>
  )

  return (
    <>
      {drawerOpen && <div className="fixed inset-0 z-40 hidden bg-scrim mobile:block" onClick={onCloseDrawer} />}
      <nav
        aria-label="檔案與畫布"
        className={`box-border flex w-65 flex-none flex-col border-r border-r-line-soft bg-sidebar p-2.5 mobile:fixed mobile:top-[var(--app-top,0)] mobile:left-0 mobile:z-41 mobile:h-[var(--app-height,100%)] mobile:w-75 mobile:border-r-0 mobile:p-3 mobile:shadow-panel ${
          drawerOpen ? '' : 'mobile:hidden'
        }`}
      >
        <div className="flex h-10 flex-none items-center justify-between pr-1 pl-2.5">
          <span className="flex items-center gap-1.5 text-16 font-semibold"><Logo />Sprout</span>
          <button type="button" className={`${railButton} mobile:hidden`} aria-label="收合側欄" title="收合側欄" onClick={onToggleCollapsed}>
            <Icon name="sidebar" />
          </button>
        </div>
        <button type="button" className={actionButton} onClick={() => void done(session.create)()}>
          <Icon name="plus" size={18} />
          新增檔案
        </button>
        <button type="button" className={actionButton} onClick={() => importInput.current?.click()}>
          <Icon name="import" size={18} />
          匯入檔案
        </button>
        <input
          ref={importInput}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={(e) => {
            void importJson(e.target.files?.[0])
            e.target.value = ''
          }}
        />
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          {section(
            `畫布・${file.title}`,
            <>
              {file.canvases.map((item) => (
                <div key={item.id} className={rowClass(item.id === canvas.id)}>
                  <button type="button" className={rowButton} onClick={() => void done(() => switchCanvas(store, item.id))()}>
                    <span className="max-w-full truncate">{item.title}</span>
                  </button>
                  <ItemMenu
                    label={`「${item.title}」的更多操作`}
                    items={[
                      { label: '重新命名', run: () => renameCanvas(store, item) },
                      {
                        label: 'Markdown',
                        run: () => {
                          switchCanvas(store, item.id)
                          onCloseDrawer()
                          onOpenMarkdown()
                        },
                      },
                      {
                        label: '刪除',
                        danger: true,
                        disabled: file.canvases.length <= 1,
                        run: () => deleteCanvas(store, item),
                      },
                    ]}
                  />
                </div>
              ))}
              <button type="button" className={`${actionButton} text-subtle`} onClick={() => void done(() => addCanvas(store))()}>
                <Icon name="plus" size={18} />
                新增畫布
              </button>
            </>,
          )}
          {section(
            '最近檔案',
            files.map((item) => (
              <div key={item.id} className={rowClass(item.id === file.id)}>
                <button type="button" className={rowButton} onClick={() => void done(() => session.open(item.id))()}>
                  <span className="max-w-full truncate">{item.title}</span>
                  <span className="text-12 font-normal text-subtle">
                    {new Date(item.updatedAt).toLocaleString('zh-TW', TIME_FORMAT)}
                  </span>
                </button>
                <ItemMenu
                  label={`「${item.title}」的更多操作`}
                  items={[
                    { label: '重新命名', run: () => void renameFile(item) },
                    { label: '匯出 JSON', run: () => void exportJson(item.id) },
                    { label: '刪除', danger: true, run: () => void removeFile(item) },
                  ]}
                />
              </div>
            )),
          )}
        </div>
        <div className="flex flex-none items-center gap-2.5 border-t border-t-line-soft pt-2 pl-1.5">
          {avatar}
          <span className="min-w-0 flex-1 truncate text-14">{account}</span>
          <ItemMenu
            label="帳號選單"
            items={[
              {
                label: '快捷鍵設定',
                run: () => {
                  onCloseDrawer()
                  onOpenShortcuts()
                },
              },
              {
                label: '色票設定',
                run: () => {
                  onCloseDrawer()
                  onOpenPalette()
                },
              },
              { label: accountAction.label, run: accountAction.run },
            ]}
          />
        </div>
      </nav>
    </>
  )
}
