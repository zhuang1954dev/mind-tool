export const TOAST_DURATION = 4000

export interface ToastItem {
  id: number
  message: string
}

type Listener = () => void

/** 提示訊息清單：每則各自計時消失，也可以提早關閉 */
export function createToaster(schedule: (run: () => void, ms: number) => unknown = setTimeout) {
  let items: readonly ToastItem[] = []
  let nextId = 1
  const listeners = new Set<Listener>()

  const emit = () => listeners.forEach((listener) => listener())

  const dismiss = (id: number) => {
    if (!items.some((item) => item.id === id)) return
    items = items.filter((item) => item.id !== id)
    emit()
  }

  const show = (message: string) => {
    const id = nextId++
    items = [...items, { id, message }]
    emit()
    schedule(() => dismiss(id), TOAST_DURATION)
  }

  const subscribe = (listener: Listener) => {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }

  return { show, dismiss, subscribe, getItems: () => items }
}

export type Toaster = ReturnType<typeof createToaster>

export const toaster = createToaster()

export const showToast = (message: string) => toaster.show(message)
