import { afterEach, expect, it, vi } from 'vitest'
import { BREAK_SECONDS } from '../../sim/calendar'
import { startBreakTimer } from '../breakTimer'

afterEach(() => vi.useRealTimers())
it('休整满 30 个真实秒才开盘，弹窗保留毫秒余量，跳过后取消旧计时器', () => {
  vi.useFakeTimers({toFake:['performance','setTimeout','clearTimeout']})
  expect(BREAK_SECONDS).toBe(30)
  const show = vi.fn(), open = vi.fn()
  const pause = startBreakTimer(BREAK_SECONDS * 1000, show, open)
  vi.advanceTimersByTime(2750)
  expect(show).toHaveBeenLastCalledWith(28)
  const remaining = pause()
  expect(remaining).toBe(27250)
  vi.advanceTimersByTime(60_000)
  expect(open).not.toHaveBeenCalled()
  const stop = startBreakTimer(remaining, show, open)
  vi.advanceTimersByTime(27249)
  expect(show).toHaveBeenLastCalledWith(1)
  expect(open).not.toHaveBeenCalled()
  vi.advanceTimersByTime(1)
  expect(open).toHaveBeenCalledTimes(1)
  stop()
  const skip = startBreakTimer(30000, show, open)
  skip()
  vi.advanceTimersByTime(60000)
  expect(open).toHaveBeenCalledTimes(1)
})
