import { describe, expect, it } from 'vitest'
import { assets } from '../../content/assets'
import { dateAt } from '../calendar'
import { confirmStatement, nextMonth, openNextDay, prepareWeek, tickMarket } from '../market'
import { projectBill } from '../billing'
import { createGame } from '../state'
import { loadArchive, SAVE_KEY } from '../storage'
import { trade } from '../trading'
import { eventDrift, eventsAt } from '../worldEvents'

const game = () => createGame({ name: '阿申', age: 25, origin: 'coder', avatar: 'coder_m' }, 41)

describe('半年股息与固收票息', () => {
  it.each(Array.from({ length: 12 }, (_, i) => (i + 10) % 12 + 1))('%i 月按收盘持仓市值结算并归档一次', month => {
    const g = game()
    g.week = ((month + 1) % 12) * 4 // 生涯从 2008 年 11 月开始
    expect(dateAt(g.week).month).toBe(month)
    prepareWeek(g)
    Object.assign(g.dividendRates, { cn3: .027, gl11: 0, gl6: .008, gl9: 0, gl5: .014 })
    g.contacts.g04 = g.contacts.b02 = 5
    g.crew = ['g04','b02']
    for (const id of ['cn3', 'fi2', 'fi10']) trade(g, id, 'long', 2, .1)
    while (!g.closed) tickMarket(g)
    openNextDay(g)
    for (const id of ['gl11', 'gl6']) trade(g, id, 'long', 2, .1)
    for (const id of ['gl9', 'gl5']) expect(trade(g, id, 'short', 1, .1)).toBe(true)
    const margin = () => Object.values(g.positions).reduce((sum, p) => sum + p.margin, 0)
    const openingMargin = margin(), openingFees = g.ledger.fees
    const cash = g.cash
    projectBill(g)
    expect(g.cash).toBe(cash)
    nextMonth(g)
    const bill = g.pendingStatement!
    const value = (id: string) => (g.positions[id]?.qty ?? 0) * g.quotes[id].price
    const fraction = month === 6 || month === 12 ? .5 : 0
    const dividend = (value('cn3') * .027 + value('gl6') * .008) * fraction
    const coupon = (value('fi2') * .034 + value('fi10') * .108 * 1.08) * 1.18 * fraction
    const interest = g.ledger.interest + value('gl5') * .014 * fraction
    expect(bill.income.dividend).toBeCloseTo(dividend)
    expect(bill.dividend).toBe(bill.income.dividend)
    expect(bill.income.coupon).toBeCloseTo(coupon)
    expect(bill.coupon).toBe(bill.income.coupon)
    expect(bill.expenses.interest).toBeCloseTo(interest)
    const releasedMargin = openingMargin - margin()
    const closeProceeds = releasedMargin + g.ledger.trading - (g.ledger.fees - openingFees)
    expect(g.cash - cash - closeProceeds).toBeCloseTo(bill.salary + dividend + coupon - bill.living - bill.housing - interest)
    expect(bill.netCashFlow).toBeCloseTo(g.cash - cash - releasedMargin - openingFees + g.ledger.incidental)
    const paid = g.cash
    nextMonth(g)
    confirmStatement(g)
    expect(g.cash).toBe(paid)
    expect(g.bills.at(-1)).toEqual(bill)
    expect(g.inbox.find(m => m.statement)?.statement).toEqual(bill)
  })

  it('读入旧账单、待确认账单和邮件时补零，持仓与现金原样恢复', () => {
    const g = game()
    trade(g, 'cn3', 'long', 1, .1)
    nextMonth(g)
    confirmStatement(g)
    nextMonth(g)
    const raw = JSON.stringify({ version: 2, game: g }, (key, value) => key === 'dividend' ? undefined : value)
    const restored = loadArchive({ getItem: key => key === SAVE_KEY ? raw : null, setItem() {}, removeItem() {} }).game!
    for (const bill of [restored.bills[0], restored.pendingStatement!, restored.inbox.find(m => m.statement)!.statement!]) {
      expect(bill.dividend).toBe(0)
      expect(bill.income.dividend).toBe(0)
    }
    expect(restored.positions).toEqual(g.positions)
    expect(restored.quotes).toEqual(g.quotes)
    expect(restored.cash).toBe(g.cash)
    confirmStatement(restored)
    expect(restored.cash).toBe(g.cash)
  })
})

describe('新股名单的事件传导', () => {
  const calendar = Array.from({ length: 824 }, (_, week) => eventsAt(41, week)).flat()
  const stocks = assets.filter(a => a.category === 'cn' || a.category === 'global')
  it('每家上市公司都有本公司公告和能够改变报价的对口产业事件', () => {
    for (const stock of stocks) {
      expect(calendar.some(e => e.layer === 'company' && e.assetId === stock.id &&
        e.title.startsWith(stock.name + ' · ') && eventDrift(e, stock) !== 0), stock.name).toBe(true)
      expect(calendar.some(e => e.layer === 'industry' && eventDrift(e, stock) !== 0), stock.name).toBe(true)
    }
  })
  it('52 个标的均拥有专属 Alpha 公告与跨资产传导事件', () => {
    for (const a of assets) {
      expect(calendar.some(e => e.layer === 'company' && e.assetId === a.id &&
        e.title.startsWith(a.name + ' · ') && eventDrift(e, a) !== 0), a.name).toBe(true)
      expect(calendar.some(e => (e.layer === 'industry' || e.layer === 'macro') && eventDrift(e, a) !== 0), a.name).toBe(true)
    }
  })
  it.each([
    ['industry', 13, 0, ['cn2','gl9'], ['gl12']],
    ['industry', 13, 1, ['gl12'], ['cn2','gl9']],
    ['industry', 10, 0, [], ['cn11','cn3','cn12']],
    ['macro', 16, 0, ['cn11','cn3','cn12'], []],
    ['macro', 17, 0, [], ['cn11','cn3','cn12']],
  ] as const)('%s 第 %i 类情景 %i 的方向与上下游一致', (layer, number, variant, up, down) => {
    const event = calendar.find(e => e.layer === layer && e.number === number && e.variant === variant)!
    for (const id of up) expect(eventDrift(event, stocks.find(a => a.id === id)!)).toBeGreaterThan(0)
    for (const id of down) expect(eventDrift(event, stocks.find(a => a.id === id)!)).toBeLessThan(0)
  })
})
