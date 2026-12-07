import { useState } from 'react'

interface Props {
  onSignIn: () => Promise<void>
}

export function SignInScreen({ onSignIn }: Props) {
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
    <div className="sign-in">
      <h1>mind-tool</h1>
      <button type="button" disabled={busy} onClick={() => void signIn()}>
        {busy ? '登入中…' : '使用 Google 登入'}
      </button>
      {failed && <p>登入失敗，請再試一次。</p>}
    </div>
  )
}
