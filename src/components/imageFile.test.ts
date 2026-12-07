import { describe, expect, it } from 'vitest'
import { shrinkToFit } from './imageFile'

/** 假的編碼：大小與面積、畫質成正比 */
const fakeEncode = (bytes: number) => async (scale: number, quality: number) =>
  new Blob([new Uint8Array(Math.round(bytes * scale * scale * quality))])

describe('shrinkToFit', () => {
  it('降低畫質就放得下時不縮小尺寸', async () => {
    const { blob, scale } = await shrinkToFit(fakeEncode(1500), 1000)
    expect(scale).toBe(1)
    expect(blob.size).toBeLessThanOrEqual(1000)
  })

  it('最低畫質仍太大時縮小尺寸', async () => {
    const { blob, scale } = await shrinkToFit(fakeEncode(10000), 1000)
    expect(scale).toBeLessThan(1)
    expect(blob.size).toBeLessThanOrEqual(1000)
  })
})
