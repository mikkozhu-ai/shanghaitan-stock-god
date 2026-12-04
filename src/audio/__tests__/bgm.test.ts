import { existsSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

class TestAudio extends EventTarget {
  src = ''
  volume = 1
  ended = false
  play = vi.fn(async () => { this.ended = false })
  pause = vi.fn()
  getAttribute(name: string) { return name === 'src' ? this.src : null }
}

describe('原声播放列表', () => {
  let audio: TestAudio
  let bgm: typeof import('../bgm')
  beforeEach(async () => {
    vi.useFakeTimers()
    vi.resetModules()
    const prefs = new Map<string, string>()
    vi.stubGlobal('window', { localStorage: { getItem: prefs.get.bind(prefs), setItem: prefs.set.bind(prefs) } })
    vi.stubGlobal('Audio', class extends TestAudio { constructor() { super(); audio = this } })
    bgm = await import('../bgm')
  })
  afterEach(() => {
    bgm.pauseBgm()
    vi.restoreAllMocks()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('八首本地曲目与增益一致，且仅 Margin Call 为负债/没钱限定', () => {
    expect(bgm.hasBgm).toBe(true)
    expect(bgm.BGM_TRACKS.map(t => t.title)).toEqual([
      '大上海', '巨富长', 'Rooftop', '走出危机', '外滩之殇', '全神贯注', '老徐汇', 'Margin Call',
    ])
    expect(new Set(bgm.BGM_TRACKS.map(t => t.id)).size).toBe(8)
    for (const [i, t] of bgm.BGM_TRACKS.entries()) {
      expect(t.src).toBe('./bgm/0' + (i + 1) + '-' + t.id + '.mp3')
      expect(existsSync('public/' + t.src)).toBe(true)
    }
    expect(bgm.BGM_TRACKS.filter(t => t.distressedOnly).map(t => t.id)).toEqual(['margin-call'])
    expect(bgm.BGM_ATTENUATION_DB).toBe(-14)
    expect(bgm.BGM_TARGET_VOLUME).toBe(0.1995)
    expect(bgm.BGM_TARGET_VOLUME).toBeGreaterThan(0.15)
    expect(bgm.BGM_TARGET_VOLUME).toBeLessThan(0.25)
  })

  it('入场首播、切歌均从零淡入，静音立即取消计时', async () => {
    expect(await bgm.playBgmOnEntry()).toBe(true)
    expect(audio.volume).toBe(0)
    vi.advanceTimersByTime(350)
    expect(audio.volume).toBeCloseTo(bgm.BGM_TARGET_VOLUME / 2, 4)
    await bgm.nextBgmTrack()
    expect(audio.volume).toBe(0)
    expect(vi.getTimerCount()).toBe(1)
    vi.advanceTimersByTime(700)
    expect(audio.volume).toBe(bgm.BGM_TARGET_VOLUME)
    expect(vi.getTimerCount()).toBe(0)
    await bgm.nextBgmTrack()
    vi.advanceTimersByTime(100)
    bgm.muteBgm()
    expect(audio.pause).toHaveBeenCalled()
    expect(vi.getTimerCount()).toBe(0)
    expect(audio.volume).toBe(0)
  })

  it('正常财务状态下随机播放 7 首常规曲目，绝不切到 Margin Call 且不连续重复', async () => {
    const changed = vi.fn()
    const unsubscribe = bgm.subscribeBgm(changed)
    bgm.setBgmDistressed(false)
    await bgm.playBgm()
    expect(bgm.currentBgmTrack().id).not.toBe('margin-call')
    let prevId = bgm.currentBgmTrack().id
    const seen = new Set<string>([prevId])
    // 遍历足够多次手动切歌与自然播毕
    for (let i = 0; i < 40; i++) {
      if (i % 2 === 0) {
        expect(await bgm.nextBgmTrack()).toBe(true)
      } else {
        audio.ended = true
        audio.dispatchEvent(new Event('ended'))
        await Promise.resolve()
      }
      const cur = bgm.currentBgmTrack()
      expect(cur.id).not.toBe('margin-call')
      expect(cur.id).not.toBe(prevId)
      expect(audio.src).toBe(cur.src)
      seen.add(cur.id)
      prevId = cur.id
    }
    expect(seen.size).toBeGreaterThanOrEqual(4)
    expect(changed).toHaveBeenCalled()
    unsubscribe()
    changed.mockClear()
    bgm.muteBgm()
    expect(changed).not.toHaveBeenCalled()
  })

  it('欠债或没钱时解锁 Margin Call 随机播放，脱困后重新移出曲库', async () => {
    expect(bgm.isBgmDistressed(50_000, 120_000, 0)).toBe(false)
    expect(bgm.isBgmDistressed(500, 120_000, 0)).toBe(false) // 全仓持仓不算没钱
    expect(bgm.isBgmDistressed(-1, 80_000, 0)).toBe(true)    // 现金为负（欠债）
    expect(bgm.isBgmDistressed(50_000, 80_000, 1)).toBe(true) // 连续负债月数 > 0
    expect(bgm.isBgmDistressed(3_600, 3_600, 0)).toBe(true)   // 总资产 ≤ 1万（没钱）

    expect(bgm.eligibleBgmIndices(false)).toHaveLength(7)
    expect(bgm.eligibleBgmIndices(true)).toHaveLength(8)

    // 欠债状态下，强制命中随机池最后一项（Margin Call）
    bgm.setBgmDistressed(true)
    vi.spyOn(Math, 'random').mockReturnValue(0.999)
    await bgm.playBgm()
    expect(bgm.currentBgmTrack().id).toBe('margin-call')
    expect(audio.src).toBe('./bgm/08-margin-call.mp3')

    // 脱困并在暂停态下，自动切离 Margin Call，不会把限定曲留在待播位
    bgm.pauseBgm()
    bgm.setBgmDistressed(false)
    expect(bgm.currentBgmTrack().id).not.toBe('margin-call')
  })

  it('重新入场沿用静音选择，静音切歌只选曲，临时停播保留启播偏好', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0)
    await bgm.playBgmOnEntry()
    bgm.muteBgm()
    vi.resetModules()
    bgm = await import('../bgm')
    expect(await bgm.playBgmOnEntry()).toBe(false)
    await bgm.nextBgmTrack()
    const pickedSrc = bgm.currentBgmTrack().src
    expect(audio.play).toHaveBeenCalledTimes(1)
    expect(await bgm.playBgm()).toBe(true)
    expect(audio.src).toBe(pickedSrc)
    bgm.pauseBgm()
    expect(await bgm.playBgmOnEntry()).toBe(true)
  })

  it('播放失败可重试，过期的播放请求不会重启淡入或中断新曲', async () => {
    await bgm.playBgm()
    audio.play.mockRejectedValueOnce(new Error('NotAllowedError'))
    expect(await bgm.nextBgmTrack()).toBe(false)
    expect(bgm.getBgmState().status).toBe('paused')
    let finish!: () => void
    audio.play.mockImplementationOnce(() => new Promise<void>(resolve => { finish = resolve }))
    const pending = bgm.playBgm()
    bgm.muteBgm()
    finish()
    expect(await pending).toBe(false)
    expect(vi.getTimerCount()).toBe(0)
    let fail!: () => void
    audio.play.mockImplementationOnce(() => new Promise<void>((_, reject) => { fail = reject }))
    const previous = bgm.playBgm()
    expect(await bgm.nextBgmTrack()).toBe(true)
    fail()
    expect(await previous).toBe(false)
    expect(bgm.getBgmState().status).toBe('playing')
    expect(vi.getTimerCount()).toBe(1)
  })
})
