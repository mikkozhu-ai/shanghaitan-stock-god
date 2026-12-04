import { describe, expect, it } from 'vitest'
import { useItem } from '../src/sim/actions'
import { BARS_PER_SESSION } from '../src/sim/calendar'
import { createGame } from '../src/sim/state'
import { trade } from '../src/sim/trading'

const game = () => createGame({ name: '测试', origin: 'coder', avatar: 'coder_m', age: 27 }, 2601)

describe('九五折建仓单', () => {
  it('旧券的固收绑定无法折价成交，但允许下一张券绑定股票', () => {
    const g = game()
    g.perks.blockEntry = 'fi1'
    expect(trade(g, 'fi1', 'long', 1, .1)).toBe(true)
    expect(g.positions.fi1.entry).toBe(g.quotes.fi1.price)
    expect(g.positions.fi1.openingFees).toBeGreaterThan(0)
    expect(g.perks.blockEntry).toBe('fi1')
    g.inventory = ['blockEntry']
    useItem(g, 0, 'cn1')
    expect(g.perks.blockEntry).toBe('cn1')
    expect(g.inventory).toEqual([])
  })
  it.each([['cn1', 'long'], ['gl1', 'long'], ['cm1', 'short']] as const)(
    '%s %s 在指定标的成功成交后兑现一次',
    (id, side) => {
      const g = game()
      g.inventory = ['blockEntry']
      useItem(g, 0, 'fi1')
      useItem(g, 0, 'al5')
      expect(g.inventory).toEqual(['blockEntry'])
      useItem(g, 0, id)
      expect(trade(g, 'cn2', 'long', 1, .1)).toBe(true)
      expect(trade(g, id, side, 1, 1, { units: Number.MAX_SAFE_INTEGER })).toBe(false)
      expect(g.perks.blockEntry).toBe(id)
      if (id === 'gl1') { g.tick = BARS_PER_SESSION; g.session = 'night' }
      const cash = g.cash, fees = g.ledger.fees, price = g.quotes[id].price * .95
      expect(trade(g, id, side, 1, .25)).toBe(true)
      const p = g.positions[id]
      expect(p.entry).toBeCloseTo(price)
      expect(p.qty).toBe(Math.floor(cash * .25 / price))
      expect(g.cash).toBeCloseTo(cash - price * p.qty)
      expect(p.openingFees).toBe(0)
      expect(g.ledger.fees).toBe(fees)
      expect(g.perks.blockEntry).toBeUndefined()
      expect(trade(g, id, side, 1, .25)).toBe(true)
      expect(g.positions[id].entry).toBeGreaterThan(price)
      expect(g.ledger.fees).toBeGreaterThan(fees)
    },
  )
})
