import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'

if (window.top !== window.self) {
  document.body.textContent = '此頁面無法在其他網站中顯示'
} else {
  void import('./App.tsx').then(({ default: App }) =>
    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        <App />
      </StrictMode>,
    ),
  )
}
