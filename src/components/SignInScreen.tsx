import { useState } from 'react'
import { Logo } from './Logo'

interface Props {
  onSignIn: () => Promise<void>
  /** 免登入使用：資料只存在這台裝置 */
  onGuest: () => void
}

export function SignInScreen({ onSignIn, onGuest }: Props) {
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  const signIn = async () => {
    setBusy(true)
    setFailed(false)
    try {
      await onSignIn()
    } catch {
      setFailed(true)
      setBusy(false)
    }
  }

  return (
    <div className="m-auto flex flex-col items-center gap-4 p-4 text-center text-muted">
      <h1 className="m-0 flex items-center gap-2 text-24 text-ink-soft"><Logo size={32} />Sprout</h1>
      <button
        type="button"
        className="min-h-11 cursor-pointer rounded-md border border-line bg-white px-5 py-0 font-inherit text-16"
        disabled={busy} onClick={() => void signIn()}>
        {busy ? '登入中…' : '使用 Google 登入'}
      </button>
      <button
        type="button"
        className="min-h-11 cursor-pointer rounded-md border-none bg-transparent px-5 py-0 font-inherit text-16 text-muted underline"
        disabled={busy} onClick={onGuest}>
        免登入使用
      </button>
      <p className="m-0 text-13">免登入時資料只存在這台裝置，不上傳雲端。</p>
      {failed && <p className="m-0 text-danger">登入失敗，請再試一次。</p>}
    </div>
  )
}
