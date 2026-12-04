import { describe, expect, it } from 'vitest'
import { assets, categories } from '../../content/assets'
import { statKeys } from '../../content/places'
import { projectBill, settleMonth } from '../billing'
import { dateAt } from '../calendar'
import { confirmStatement, nextMonth, openNextDay, tickMarket } from '../market'
import type { Game, MonthlyStatement } from '../model'
import { createGame, reduceGame } from '../state'
import { loadArchive, SAVE_KEY } from '../storage'
import { closePosition, netWorth, sellHome, trade } from '../trading'

const game = () => createGame({ name: '陆申', age: 26, origin: 'heir', avatar: 'heir_m' }, 105)
function restore(g: Game, omit: string[] = []) {
  const raw = JSON.stringify({ version: 2, game: g }, (key, value) => omit.includes(key) ? undefined : value)
  return loadArchive({ getItem: key => key === SAVE_KEY ? raw : null, setItem() {}, removeItem() {} }).game!
}

describe('月末资产表现', () => {
  it('52 个标的按各自期初价等权计量，分开记录落袋、浮盈、空仓和零盈亏参与', () => {
    const g = game(), open = g.ledger.openingPrices
    const order = { units: 2, free: true }
    trade(g, 'cn3', 'long', 2, 1, order)
    trade(g, 'fi1', 'long', 1, 1, order)
    closePosition(g, 'fi1')
    g.quotes.cn3.price = open.cn3 * (1 + (assets.findIndex(a => a.id === 'cn3') - 25) / 100)
    closePosition(g, 'cn3')
    while (!g.closed) tickMarket(g)
    openNextDay(g)
    trade(g, 'gl1', 'short', 3, 1, order)
    assets.forEach((a, i) => { g.quotes[a.id].price = open[a.id] * (1 + (i - 25) / 100) })
    const shortPnl = 2 * (open.gl1 - g.quotes.gl1.price)
    const homePnl = g.quotes.al1.price - open.al1
    settleMonth(g)
    const b = g.pendingStatement!, p = b.assetPerformance!
    expect(p.categories.map(c => c.label)).toEqual(Object.values(categories))
    for (const row of p.categories) {
      const moves = assets.flatMap((a, i) => a.category === row.category ? [i - 25] : [])
      expect(row.marketReturnPct).toBeCloseTo(moves.reduce((a, n) => a + n, 0) / moves.length, 10)
      expect(row.held).toBe(row.category !== 'comm')
    }
    const [cn, global, fi, , alt] = p.categories
    expect(cn.realizedPnl).toBeCloseTo(2 * (g.quotes.cn3.price - open.cn3))
    expect(cn.unrealizedPnl).toBe(0)
    expect(global).toMatchObject({ realizedPnl: 0, unrealizedPnl: shortPnl, holdingValue: 2 * g.quotes.gl1.price })
    expect(fi).toMatchObject({ held: true, realizedPnl: 0, holdingValue: 0 })
    expect(alt).toMatchObject({ realizedPnl: b.rent, unrealizedPnl: homePnl, holdingValue: g.quotes.al1.price })
    expect(p.totalRealizedPnl).toBeCloseTo(cn.realizedPnl + b.rent)
    expect(p.totalUnrealizedPnl).toBeCloseTo(shortPnl + homePnl)
    expect(p.holdings.map(h => [h.id, h.side])).toEqual([['al1', 'home'], ['gl1', 'short']])
    expect(p.holdings[1].unrealizedPnlPct).toBeCloseTo(shortPnl / (2 * open.gl1) * 100)
  })

  it('卖房、股息和票息只在交割时入账一次，确认账单后清空本月分类账', () => {
    const g = game()
    nextMonth(g)
    confirmStatement(g)
    g.quotes.al1.price = g.homes.al1.basis + 5000
    sellHome(g, 'al1')
    trade(g, 'cn3', 'long', 1, .1)
    trade(g, 'fi2', 'long', 1, .1)
    const before = { ...g.ledger.realizedByCat }
    projectBill(g)
    expect(g.ledger.realizedByCat).toEqual(before)
    nextMonth(g)
    const b = g.pendingStatement!
    expect(b.dividend).toBeGreaterThan(0)
    expect(b.coupon).toBeGreaterThan(0)
    expect(g.ledger.realizedByCat).toEqual({ cn: b.dividend, fi: b.coupon, alt: 5000 })
    settleMonth(g)
    expect(b.assetPerformance!.totalRealizedPnl).toBeCloseTo(b.dividend + b.coupon + 5000)
    expect(restore(g).pendingStatement).toEqual(b)
    confirmStatement(g)
    expect(g.ledger.realizedByCat).toEqual({})
  })

  it('交易指令保留上一帧账本，旧档以恢复时的市价、净资产和五维建立基准', () => {
    const initial = game()
    const g = reduceGame(initial, { type: 'trade', id: 'cn3', side: 'long', lev: 1, size: .1 })
    expect(initial.ledger.realizedByCat).toEqual({})
    expect(g.ledger.realizedByCat.cn).toBe(0)
    nextMonth(g)
    confirmStatement(g)
    nextMonth(g)
    const loaded = restore(g, ['assetPerformance', 'annual', 'openingPrices', 'yearOpeningPrices',
      'yearOpeningStats', 'yearOpeningWorth', 'realizedByCat'])
    expect(loaded.cash).toBe(g.cash)
    expect(loaded.ledger.yearOpeningStats).toEqual(g.stats)
    expect(loaded.ledger.yearOpeningWorth).toBe(netWorth(g))
    for (const { id } of assets) {
      expect(loaded.ledger.openingPrices[id]).toBe(g.quotes[id].price)
      expect(loaded.ledger.yearOpeningPrices[id]).toBe(g.quotes[id].price)
    }
    confirmStatement(loaded)
    nextMonth(loaded)
    expect(loaded.pendingStatement!.assetPerformance!.categories).toHaveLength(5)
  })

  it('旧档当月已平仓的损益仍计入月报和年报总额，分类明细标记为不完整', () => {
    const g = game()
    trade(g, 'cn3', 'long', 1, .25)
    g.quotes.cn3.price *= 1.1
    closePosition(g, 'cn3')
    const loaded = restore(g, ['openingPrices', 'yearOpeningPrices', 'realizedByCat'])
    for (let i = 0; i < 2; i++) {
      nextMonth(loaded)
      const b = loaded.pendingStatement!
      const report = i === 0 ? b : b.annual!
      expect(report.assetPerformance!.partialHistory).toBe(true)
      expect(report.assetPerformance!.totalRealizedPnl).toBeCloseTo(g.ledger.trading + report.income.rent)
      confirmStatement(loaded)
    }
    expect(loaded.ledger.restoredYear).toBeUndefined()
  })
})

it('2008 两个月与 2009 十二个月独立结算，全年市场收益从期初计量，金额与各月逐项对账', () => {
  let g = game()
  for (const count of [2, 12]) {
    const opening = Object.fromEntries(assets.map(a => [a.id, g.quotes[a.id].price]))
    const worth = netWorth(g), stats = { ...g.stats }, months: MonthlyStatement[] = []
    expect(g.ledger.yearOpeningPrices).toEqual(opening)
    expect(g.ledger.yearOpeningWorth).toBe(worth)
    expect(g.ledger.yearOpeningStats).toEqual(stats)
    for (let i = 0; i < count; i++) {
      if (i === 0) trade(g, 'cn3', 'long', 2, .25)
      if (i === 1) closePosition(g, 'cn3')
      const monthOpen = Object.fromEntries(assets.map(a => [a.id, g.quotes[a.id].price]))
      expect(g.ledger.openingPrices).toEqual(monthOpen)
      nextMonth(g)
      const b = g.pendingStatement!
      months.push(b)
      expect(!!b.annual).toBe(dateAt(g.week).month === 12)
      if (b.annual) {
        const a = b.annual
        expect(a.year).toBe(count === 2 ? 2008 : 2009)
        expect(a.monthsCovered).toBe(count)
        for (const key of Object.keys(a.income) as (keyof typeof a.income)[])
          expect(a.income[key]).toBe(months.reduce((s, m) => s + m.income[key], 0))
        for (const key of Object.keys(a.expenses) as (keyof typeof a.expenses)[])
          expect(a.expenses[key]).toBe(months.reduce((s, m) => s + m.expenses[key], 0))
        expect(a.netCashFlow).toBe(months.reduce((s, m) => s + m.netCashFlow, 0))
        expect(a.netWorthChange).toBeCloseTo(months.reduce((s, m) => s + m.netWorthChange, 0))
        expect(a.annualReturnPct).toBeCloseTo((netWorth(g) / worth - 1) * 100, 10)
        for (const k of statKeys) expect(a.statGrowth[k]).toBe(months.reduce((s, m) => s + m.statGrowth[k], 0))
        for (const [index, row] of a.assetPerformance.categories.entries()) {
          const members = assets.filter(s => s.category === row.category)
          expect(row.marketReturnPct).toBeCloseTo(members.reduce((s, m) => s + g.quotes[m.id].price / opening[m.id] - 1, 0) * 100 / members.length, 9)
          const rows = months.map(m => m.assetPerformance!.categories[index])
          expect(row.held).toBe(rows.some(r => r.held))
          expect(row.realizedPnl).toBe(rows.reduce((s, r) => s + r.realizedPnl, 0))
          expect(row.unrealizedPnl).toBe(rows.at(-1)!.unrealizedPnl)
        }
        expect(a.assetPerformance.holdings).toEqual(b.assetPerformance!.holdings)
      }
      confirmStatement(g)
      if (i === 0) g = restore(g)
    }
  }
})
