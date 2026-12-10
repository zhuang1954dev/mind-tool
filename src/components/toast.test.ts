import { describe, expect, it } from 'vitest'
import { TOAST_DURATION, createToaster } from './toast'

/** 手動推進時間的計時器 */
function fakeClock() {
  let now = 0
  const timers: { at: number; run: () => void }[] = []
  const schedule = (run: () => void, ms: number) => timers.push({ at: now + ms, run })
  const advance = (ms: number) => {
    now += ms
    timers.filter((timer) => timer.at <= now).forEach((timer) => {
      timers.splice(timers.indexOf(timer), 1)
      timer.run()
    })
  }
  return { schedule, advance }
}

const messages = (toaster: ReturnType<typeof createToaster>) => toaster.getItems().map((item) => item.message)

describe('createToaster', () => {
  it('顯示後到時間自動消失', () => {
    const clock = fakeClock()
    const toaster = createToaster(clock.schedule)
    toaster.show('匯出失敗')
    expect(messages(toaster)).toEqual(['匯出失敗'])
    clock.advance(TOAST_DURATION - 1)
    expect(messages(toaster)).toEqual(['匯出失敗'])
    clock.advance(1)
    expect(messages(toaster)).toEqual([])
  })

  it('多則訊息同時顯示，各自計時', () => {
    const clock = fakeClock()
    const toaster = createToaster(clock.schedule)
    toaster.show('第一則')
    clock.advance(1000)
    toaster.show('第二則')
    expect(messages(toaster)).toEqual(['第一則', '第二則'])
    clock.advance(TOAST_DURATION - 1000)
    expect(messages(toaster)).toEqual(['第二則'])
    clock.advance(1000)
    expect(messages(toaster)).toEqual([])
  })

  it('可以提早關閉，計時到時不再通知', () => {
    const clock = fakeClock()
    const toaster = createToaster(clock.schedule)
    let notified = 0
    toaster.subscribe(() => notified++)
    toaster.show('剪貼簿')
    toaster.dismiss(toaster.getItems()[0].id)
    expect(messages(toaster)).toEqual([])
    clock.advance(TOAST_DURATION)
    expect(notified).toBe(2)
  })
})
