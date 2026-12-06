import { expect, it } from 'vitest'
import { socialOrigins, socialSample } from '../../../scripts/balance/socialSample'

it('三种出身不交易、全力社交的 240 周节奏', () => {
  for (const origin of socialOrigins) {
    const r = socialSample(origin, 7)
    expect.soft(r.known12,origin).toBeLessThanOrEqual(10)
    expect.soft(r.known48,origin).toBeGreaterThanOrEqual(6)
    expect.soft(r.known48,origin).toBeLessThanOrEqual(22)
    expect(r.highTier,origin).toBe(0)
    expect(r.asks, origin).toBeLessThanOrEqual(8)
    expect(r.first4, origin).toBe(Infinity)
    expect(r.gain12, origin).toHaveLength(3)
    for (const gain of r.gain12) expect(gain, origin).toBeLessThanOrEqual(12)
    expect(r.max48, origin).toBeLessThanOrEqual(80)
    expect(r.first100, origin).toBeGreaterThanOrEqual(150)
    expect(r.all75, origin).toBe(false)
    expect(r.circle, origin).toBeLessThanOrEqual(1)
    expect(r.multiple, origin).toBeLessThanOrEqual(3)
  }
}, 60_000)
