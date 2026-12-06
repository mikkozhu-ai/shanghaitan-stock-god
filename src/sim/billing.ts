import { lifeTerms } from './lifeLine'
import { passiveAmount } from './model'
import { circles, growth } from '../content/growth'
import { changeReputation, checkCircle, refreshDerivedStats } from './derivedStats'
import { settleReputation } from './reputation'
import type { Category } from '../content/assets'
import { sideHustleById, type SideHustleId } from '../content/career'
import { regimes } from '../content/macro'
import { origins } from '../content/origins'
import { statKeys, type FiveStats } from '../content/places'
import { regimeNotes } from '../content/regimeNotes'
import {
  TICKS, hasPassive, assetById, active, clock, announce,
  type Game, type Ledger, type MacroReport, type MonthlyBattleReport, type MonthlyStatement,
} from './model'
import { closePosition, netWorth, weeklyInterest } from './trading'
import { financeFactor, maxEnergy, salaryMultiplier, train, zeroStats } from './stats'
import { dateAt, periodAt } from './macro'
import { sendMail } from './mail'
import { dividendRate } from './dividends'
import { sequence } from './rng'
import { accountForMissingHistory, assetPerformance, snapshotPrices, summarizeYear } from './performance'
export type { MonthlyStatement } from './model'
export function newLedger(stats: FiveStats, worth: number, quotes: Game['quotes'], carryYear?: Ledger): Ledger {
  const prices = snapshotPrices(quotes)
  return { trading: 0, incidental: 0, services: 0, equipment: 0, fees: 0, poker: 0, interest: 0,
    reputationChanges: {}, openingWorth: worth, openingStats: { ...stats }, openingPrices: prices, realizedByCat: {}, trades: [],
    yearOpeningWorth: carryYear?.yearOpeningWorth ?? worth, yearOpeningStats: carryYear?.yearOpeningStats ?? { ...stats },
    yearOpeningPrices: carryYear?.yearOpeningPrices ?? prices, restoredYear: carryYear?.restoredYear }
}
function buildMacroReport(g: Game, b: MonthlyStatement): MacroReport {
  const monthIdx = Math.floor(g.week / 4)
  const d = dateAt(g.week)
  const currentPeriod = periodAt(g.script, g.week)
  const currentRegime = regimes[currentPeriod.regime]
  const categoryReturns: Record<Category, number> = { cn: 0, global: 0, fi: 0, comm: 0, alt: 0 }
  for (const c of b.assetPerformance?.categories ?? []) {
    categoryReturns[c.category] = c.marketReturnPct
  }
  const history = g.script
    .filter(p => p.start <= monthIdx)
    .map(p => {
      const r = regimes[p.regime]
      const ended = p.start + p.months - 1 <= monthIdx
      return {
        regimeId: r.id,
        regimeName: r.name,
        months: ended ? p.months : monthIdx - p.start + 1,
        ongoing: !ended,
      }
    })
  return {
    year: d.year,
    month: d.month,
    regimeId: currentRegime.id,
    regimeName: currentRegime.name,
    feature: regimeNotes[currentRegime.id] ?? '',
    categoryReturns,
    history,
  }
}
function buildBattleReport(g: Game, b: MonthlyStatement): MonthlyBattleReport {
  const salaryIncome = b.income.salary
  const realizedInv = b.income.trading + b.income.dividend + b.income.coupon + b.income.rent - b.expenses.fees - b.expenses.interest
  const investmentProfit = realizedInv + (b.assetPerformance?.totalUnrealizedPnl ?? 0) - (g.ledger.openingUnrealized ?? 0)
  const baseWorth = Math.max(1, g.ledger.openingWorth)
  const investmentReturnPct = (investmentProfit / baseWorth) * 100
  const cnReturnPct = b.assetPerformance?.categories.find(c => c.category === 'cn')?.marketReturnPct ?? 0
  const trades = g.ledger.trades ?? []
  const winCount = trades.filter(t => t.pnl > 0).length
  const sorted = [...trades].sort((x, y) => y.pnl - x.pnl)
  return {
    salaryIncome,
    investmentProfit,
    investmentReturnPct,
    cnReturnPct,
    excessOverCnPct: investmentReturnPct - cnReturnPct,
    tradeCount: trades.length,
    winCount,
    winRatePct: trades.length ? Math.round((winCount / trades.length) * 100) : null,
    bestTrade: sorted[0],
    worstTrade: sorted.length ? sorted[sorted.length - 1] : undefined,
  }
}
function statement(g: Game, final: boolean): MonthlyStatement {
  const origin = origins[g.person.origin], l = g.ledger
  const calendarMonth = dateAt(g.week).month
  const payoutMonth = calendarMonth === 6 || calendarMonth === 12
  let dividend = 0, compensation = 0, coupon = 0, projectedInterest = 0, rent = 0, mortgage = 0, principal = 0
  let bonus = Math.max(0, g.cash) * passiveAmount(g, 'deposit')
  const couponTime = clock(g) - Number(final && g.closed)
  for (const [id, p] of Object.entries(g.positions)) {
    const a = assetById[id], value = p.qty * g.quotes[id].price
    if (payoutMonth) {
      const halfValue = value / 2
      if (p.side === 'short') {
        compensation += halfValue * (dividendRate(g, id) + (a.coupon ?? 0))
      } else {
        const stockIncome = halfValue * dividendRate(g, id)
        const couponBoost = (active(g, 'creditLine', id, couponTime) ? 2 : 1) * (1 + passiveAmount(g, 'underwriter')) *
          (hasPassive(g, 'cloCoupon') && a.factorSector === '信用债与结构融资' ? 1 + passiveAmount(g, 'cloCoupon') : 1)
        const bondIncome = halfValue * (a.coupon ?? 0) * couponBoost
        dividend += stockIncome
        coupon += bondIncome
        if (final) l.realizedByCat[a.category] = (l.realizedByCat[a.category] ?? 0) + stockIncome + bondIncome
      }
    }
    if (hasPassive(g, 'exhibit') && a.sector === '绝版卡牌') bonus += value * passiveAmount(g, 'exhibit')
    projectedInterest += weeklyInterest(g, p, id)
  }
  for (const [id, h] of Object.entries(g.homes)) {
    const a = assetById[id]
    const rental = (a.rent ?? 0) * (1 + passiveAmount(g, 'familyCredit', 'rentalBonus')) * (1 + passiveAmount(g, 'landlord'))
    rent += rental
    if (final) l.realizedByCat[a.category] = (l.realizedByCat[a.category] ?? 0) + rental
    const payment = Math.min(h.loan, h.principal)
    principal += payment
    mortgage += payment + ((h.freeUntil ?? 0) > clock(g) ? 0 : h.loan * .003 * financeFactor(g))
  }
  const month = Math.floor(g.week / 4)
  // P0-1 修 bug：神童 22 岁大学毕业后获得正式收入（参照码农的 70%）
  const terms = lifeTerms(g)
  const graduatedProdigy = g.person.origin === 'prodigy' && g.lifeChoices.some(c => c.event === 'graduate')
  let salary = graduatedProdigy ? Math.round(origins.coder.income * 0.7) : origin.income
  if (g.person.origin === 'broker' && calendarMonth === 12) salary += origin.income * (2 + terms.december)
  if (g.person.origin === 'host' && !terms.fixedPay) salary = Math.round(salary * (.7 + sequence(g.seed ^ Math.imul(month + 1, 60013)).next() * .6))
  salary = Math.round(salary * terms.salary * salaryMultiplier(g.stats.ability, month))
  if (g.cityBuffs?.salaryBonusMonth === month) salary = Math.round(salary * 1.3)
  const baseLiving = (graduatedProdigy ? origin.graduateLiving! : origin.living)
  const baseRent = graduatedProdigy ? 3200 : origin.rent
  const living = Math.max(0,baseLiving + terms.living) * (1 - passiveAmount(g, 'budget'))
  let housing = Object.keys(g.homes).length ? 0 : Math.max(0, baseRent - passiveAmount(g, 'rentCut'))
  if (housing > 0 && (g.rentDiscountMonths ?? 0) > 0) housing = Math.max(0, housing - (g.rentDiscountAmount ?? 500))
  if (housing > 0 && g.cityBuffs?.rentDeltaMonth === month) housing = Math.max(0, housing + (g.cityBuffs.rentDelta ?? 0))
  const overdraftInterest = g.cash < 0 ? Math.round(Math.abs(g.cash) * 0.02) : 0
  const interest = l.interest + compensation + overdraftInterest + (final ? 0 : projectedInterest * (4 - g.week % 4 - (g.tick + Number(g.closed)) / TICKS))
  const allowance = g.person.origin === 'prodigy' && !graduatedProdigy ? growth.originBudgets.prodigy.allowance : 0
  bonus += terms.income
  const income = { allowance, salary, dividend, coupon, rent, trading: l.trading, incidental: l.incidental + bonus }
  const expenses = { living, housing, mortgage, interest, services: l.services, equipment: l.equipment, fees: l.fees, poker: l.poker }
  const sum = (values: Record<string, number>) => Object.values(values).reduce((a, b) => a + b, 0)
  const net = sum(income) - sum(expenses)
  const statGrowth = zeroStats()
  for (const k of statKeys) statGrowth[k] = g.stats[k] - l.openingStats[k]
  return {
    month, lifeReasons: terms.reasons, salary, dividend, coupon, rent, extra: income.incidental, living, housing, mortgage, principal, interest, net,
    circleTitle: circles[g.circle].title, overdraftInterest: overdraftInterest || undefined,
    netCashFlow: net, netWorthChange: netWorth(g) - l.openingWorth, statGrowth, income, expenses
  }
}
export function projectBill(g: Game): MonthlyStatement { return g.pendingStatement ?? statement(g, false) }
export function settleMonth(g: Game) {
  if (g.pendingStatement || g.ended) return
  const b = statement(g, true)
  // 交易、购物与委托在发生时已入账。月底只划转本次应收应付（含信用透支息）。
  g.cash += (b.income.allowance ?? 0) + b.salary + b.dividend + b.coupon + b.rent + b.extra - g.ledger.incidental - b.living - b.housing - b.mortgage - b.interest
  for (const h of Object.values(g.homes)) h.loan = Math.max(0, h.loan - h.principal)

  // 现金流软约束：负债扣少量声望/体力；连续 2 个月透支则小额变现流动持仓填坑
  const debtPenalty = g.cash < 0
  if (g.cash < 0) {
    g.debtMonths = (g.debtMonths ?? 0) + 1
    train(g, { vitality: -2 })
    if (g.debtMonths >= 2) {
      const cashBefore = g.cash
      const liquidIds = Object.keys(g.positions)
        .filter(id => assetById[id]?.category !== 'alt')
        .sort((a, c) => (g.positions[a].qty * g.quotes[a].price) - (g.positions[c].qty * g.quotes[c].price))
      const beforeIncidental = g.ledger.incidental
      const beforeTrading = g.ledger.trading, beforeFees = g.ledger.fees
      let sold = false
      for (const id of liquidIds) {
        if (g.cash >= 0) break
        closePosition(g, id, 'debt')
        sold = true
      }
      if (sold) {
        g.ledger.forcedCloses = (g.ledger.forcedCloses ?? 0) + 1
        b.income.trading = g.ledger.trading
        b.expenses.fees = g.ledger.fees
        const extra = g.ledger.incidental - beforeIncidental
        b.extra += extra
        b.income.incidental += extra
        b.net += extra + g.ledger.trading - beforeTrading - (g.ledger.fees - beforeFees)
        b.netCashFlow = b.net
      }
      const recovered = Math.max(0, Math.round(g.cash - cashBefore))
      if (recovered > 0) b.forcedLiquidation = recovered
    }
  } else {
    g.debtMonths = 0
  }

  b.netWorthChange = netWorth(g) - g.ledger.openingWorth
  b.assetPerformance = assetPerformance(g, g.ledger.openingPrices, g.ledger.realizedByCat)
  if (g.ledger.restoredMonth) accountForMissingHistory(b.assetPerformance, b.income)
  b.macroReport = buildMacroReport(g, b)
  b.battleReport = buildBattleReport(g, b)
  if (dateAt(g.week).month === 12) b.annual = summarizeYear(g, b)
  b.hadTrade = !!g.ledger.hadTrade
  settleReputation(g, b, debtPenalty)
  checkCircle(g)
  b.circleTitle = circles[g.circle].title
  for (const key of statKeys) {
    b.statGrowth[key] = g.stats[key] - g.ledger.openingStats[key]
    if (b.annual) b.annual.statGrowth[key] = g.stats[key] - g.ledger.yearOpeningStats[key]
  }
  g.pendingStatement = b
}
export function sideHustlePay(g: Game, id: SideHustleId): number {
  const def = sideHustleById[id]
  if (id === 'didi') {
    const bonus = Object.keys(g.homes).length > 0 || g.stats.wealth >= 40 ? 800 : 0
    return def.basePay + bonus
  }
  if (id === 'ktvPartTime') {
    return def.basePay + Math.min(4000, g.stats.charm * 40)
  }
  return def.basePay
}
export function performSideHustle(g: Game, id: SideHustleId): boolean {
  const bill = g.pendingStatement
  const def = sideHustleById[id]
  if (!bill || !def) return false
  if (g.sideHustleMonth === bill.month) {
    announce(g, '本月已完成应急兼职')
    return false
  }
  if (def.energyCost > 0 && g.energy < def.energyCost) {
    announce(g, `精力不足，需要 ${def.energyCost} 点`)
    return false
  }
  const pay = sideHustlePay(g, id)
  g.energy = Math.max(0, g.energy - def.energyCost)
  if (def.vitalityXpCost > 0) train(g, { vitality: -def.vitalityXpCost })
  if (def.reputationCost > 0) changeReputation(g, -def.reputationCost, '应急兼职')
  bill.reputationChanges = { ...g.ledger.reputationChanges }
  g.cash += pay
  if (g.cash >= 0) g.debtMonths = 0
  g.sideHustleMonth = bill.month
  bill.extra += pay
  bill.income.incidental += pay
  bill.net += pay
  bill.netCashFlow += pay
  bill.netWorthChange += pay
  checkCircle(g)
  bill.circleTitle = circles[g.circle].title
  for (const key of statKeys) bill.statGrowth[key] = g.stats[key] - g.ledger.openingStats[key]
  if (bill.annual) bill.annual = summarizeYear(g, bill)
  announce(g, `${def.title}入账 ¥${pay.toLocaleString('zh-CN')}`)
  return true
}
export function archiveStatement(g: Game) {
  const b = g.pendingStatement
  if (!b) return
  refreshDerivedStats(g)
  g.bills.push(b)
  const worthNow = netWorth(g)
  g.worthHistory.push({ week: g.week, worth: Math.round(worthNow) })
  sendMail(g, {
    category: 'bill', title: dateAt(g.week).year + '年' + dateAt(g.week).month + '月收支结算单',
    body: '本月净现金流 ' + Math.round(b.netCashFlow) + ' 元', statement: b
  })
  g.pendingStatement = null
  g.ledger = newLedger(g.stats, worthNow, g.quotes, dateAt(g.week).month === 12 ? undefined : g.ledger)
  g.ledger.openingUnrealized = b.assetPerformance?.totalUnrealizedPnl ?? 0
  if ((g.rentDiscountMonths ?? 0) > 0) g.rentDiscountMonths = (g.rentDiscountMonths ?? 1) - 1
  // T026 §3：精力改为每日/周末回复，月结不再回满
  g.energy = Math.min(maxEnergy(g), g.energy)
}
