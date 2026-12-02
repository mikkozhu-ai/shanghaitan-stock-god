import { origins } from '../content/origins'
import { statKeys, type FiveStats } from '../content/places'
import { TICKS, hasPassive, assetById, active, clock, type Game, type Ledger, type MonthlyStatement } from './model'
import { netWorth, weeklyInterest } from './trading'
import { financeFactor, maxEnergy, zeroStats } from './stats'
import { dateAt } from './macro'
import { sendMail } from './mail'
import { sequence } from './rng'
export type { MonthlyStatement } from './model'
export function newLedger(openingStats: FiveStats, openingWorth: number): Ledger {
  return { trading: 0, incidental: 0, services: 0, equipment: 0, fees: 0, poker: 0, interest: 0, openingWorth, openingStats: { ...openingStats } }
}
function statement(g: Game, final: boolean): MonthlyStatement {
  const origin = origins[g.person.origin], l = g.ledger
  let coupon = 0, projectedInterest = 0, rent = 0, mortgage = 0, principal = 0
  let bonus = (g.traits.includes('trusted') ? 1200 : 0) + (hasPassive(g, 'deposit') ? Math.max(0, g.cash) * .002 : 0)
  for (const [id, p] of Object.entries(g.positions)) {
    const a = assetById[id], value = p.qty * g.quotes[id].price
    let monthly = value * (a.coupon ?? 0) / 12
    if (p.side === 'long') monthly *= (active(g, 'coupon', id) ? 2 : 1) * (hasPassive(g, 'underwriter') ? 1.18 : 1) * (hasPassive(g, 'cloCoupon') && a.segment.startsWith('CLO') ? 1.08 : 1)
    coupon += monthly * (p.side === 'short' ? -1 : 1)
    if (hasPassive(g, 'exhibit') && a.sector === '绝版卡牌') bonus += value * .002
    projectedInterest += weeklyInterest(g, p)
  }
  for (const [id, h] of Object.entries(g.homes)) {
    rent += (assetById[id].rent ?? 0) * (hasPassive(g, 'familyCredit') ? 1.15 : 1) * (hasPassive(g, 'landlord') ? 1.08 : 1)
    const payment = Math.min(h.loan, h.principal)
    principal += payment
    mortgage += payment + ((h.freeUntil ?? 0) > clock(g) ? 0 : h.loan * .003 * financeFactor(g))
  }
  const month = Math.floor(g.week / 4)
  let salary = origin.income
  if (g.person.origin === 'broker' && dateAt(g.week).month === 12) salary += origin.income * 2
  if (g.person.origin === 'host') salary = Math.round(salary * (.7 + sequence(g.seed ^ Math.imul(month + 1, 60013)).next() * .6))
  const living = origin.living * (g.traits.includes('frugal') ? .88 : 1) * (hasPassive(g, 'budget') ? .94 : 1) * (g.perks.frugal ? .7 : 1)
  const housing = Object.keys(g.homes).length ? 0 : Math.max(0, origin.rent - (hasPassive(g, 'rentCut') ? 1000 : 0))
  const interest = l.interest + (final ? 0 : projectedInterest * (4 - g.week % 4 - (g.tick + Number(g.closed)) / TICKS))
  const income = { salary, coupon, rent, trading: l.trading, incidental: l.incidental + bonus }
  const expenses = { living, housing, mortgage, interest, services: l.services, equipment: l.equipment, fees: l.fees, poker: l.poker }
  const sum = (values: Record<string, number>) => Object.values(values).reduce((a, b) => a + b, 0)
  const net = sum(income) - sum(expenses)
  const statGrowth = zeroStats()
  for (const k of statKeys) statGrowth[k] = g.stats[k] - l.openingStats[k]
  return {
    month, salary, coupon, rent, extra: income.incidental, living, housing, mortgage, principal, interest, net,
    netCashFlow: net, netWorthChange: netWorth(g) - l.openingWorth, statGrowth, income, expenses
  }
}
export function projectBill(g: Game): MonthlyStatement { return g.pendingStatement ?? statement(g, false) }
export function settleMonth(g: Game) {
  if (g.pendingStatement || g.ended) return
  const b = statement(g, true)
  // 交易、购物与委托在发生时已入账。月底只划转本次应收应付。
  g.cash += b.salary + b.coupon + b.rent + b.extra - g.ledger.incidental - b.living - b.housing - b.mortgage - b.interest
  for (const h of Object.values(g.homes)) h.loan = Math.max(0, h.loan - h.principal)
  b.netWorthChange = netWorth(g) - g.ledger.openingWorth
  g.pendingStatement = b
}
export function archiveStatement(g: Game) {
  const b = g.pendingStatement
  if (!b) return
  g.bills.push(b)
  sendMail(g, {
    category: 'bill', title: dateAt(g.week).year + '年' + dateAt(g.week).month + '月收支结算单',
    body: '本月净现金流 ' + Math.round(b.netCashFlow) + ' 元', statement: b
  })
  g.pendingStatement = null
  g.ledger = newLedger(g.stats, netWorth(g))
  g.energy = Math.min(maxEnergy(g), g.energy + (g.traits.includes('resilient') ? 6 : 4))
  g.hands = 3
  delete g.perks.frugal
}
