import { useSyncExternalStore } from 'react'
import type { Toaster } from './toast'
import { toaster as defaultToaster } from './toast'
import './ToastHost.css'

/** 顯示提示訊息：放在工具列旁，桌面在工具列下方、手機在工具列上方；點一下關閉 */
export function ToastHost({ toaster = defaultToaster }: { toaster?: Toaster }) {
  const items = useSyncExternalStore(toaster.subscribe, toaster.getItems)
  return (
    <div className="toast-anchor">
      <div className="toast-list" role="status" aria-live="polite">
        {items.map((item) => (
          <button key={item.id} type="button" className="toast" onClick={() => toaster.dismiss(item.id)}>
            {item.message}
          </button>
        ))}
      </div>
    </div>
  )
}
