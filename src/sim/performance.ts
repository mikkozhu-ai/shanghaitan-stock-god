import { assets, categories, type Category } from '../content/assets'
import { statKeys } from '../content/places'
import { dateAt } from './calendar'
import type { AnnualSummary, AssetPerformance, CategoryAmounts, Game, MonthlyStatement, StatementHolding } from './model'
import { netWorth, profit } from './trading'

const groups = (Object.keys(categories) as Category[]).map(category => ({
  category, label: categories[category], members: assets.filter(a => a.category === category)
}))

export function snapshotPrices(quotes: Game['quotes']) {
  return Object.fromEntries(assets.map(a => [a.id, quotes[a.id].price]))
}

export function assetPerformance(g: Game, opening: Record<string, number>, realized: CategoryAmounts): AssetPerformance {
  const holdings: StatementHolding[] = []
  const rows = groups.map(({ category, label, members }) => {
    let returns = 0, holdingValue = 0, unrealizedPnl = 0
    for (const { id, name } of members) {
      const price = g.quotes[id].price
      returns += price / opening[id] - 1
      const p = g.positions[id], h = g.homes[id]
      if (!p && !h) continue
      const value = price * (p?.qty ?? 1)
      const pnl = p ? profit(p, price) : price - h.basis
      const cost = p ? p.entry * p.qty : h.basis
      holdings.push({ id, name, category, side: p?.side ?? 'home', holdingValue: value,
        unrealizedPnl: pnl, unrealizedPnlPct: pnl / cost * 100 })
      holdingValue += value
      unrealizedPnl += pnl
    }
    return { category, label, marketReturnPct: returns * 100 / members.length,
      held: holdingValue > 0 || realized[category] !== undefined,
      realizedPnl: realized[category] ?? 0, unrealizedPnl, holdingValue }
  })
  return { categories: rows, holdings: holdings.sort((a, b) => b.holdingValue - a.holdingValue),
    totalRealizedPnl: rows.reduce((n, row) => n + row.realizedPnl, 0),
    totalUnrealizedPnl: rows.reduce((n, row) => n + row.unrealizedPnl, 0) }
}

function annualLines<K extends string>(lines: Record<K, number>[]) {
  const totals = { ...lines[0] }
  for (const key of Object.keys(totals) as K[]) {
    totals[key] = lines.reduce<number>((sum, line) => sum + line[key], 0)
  }
  return totals
}

// 旧档保留了个人收入分项，可据此对账总额，但不能恢复缺失的分类流水。
export function accountForMissingHistory(performance: AssetPerformance, income: MonthlyStatement['income']) {
  performance.partialHistory = true
  performance.totalRealizedPnl = income.trading + income.dividend + income.coupon + income.rent
}

export function summarizeYear(g: Game, december: MonthlyStatement): AnnualSummary {
  const year = dateAt(g.week).year
  const months = [...g.bills.filter(b => dateAt(b.month * 4).year === year), december]
  const realized: CategoryAmounts = {}
  for (const b of months) {
    for (const row of b.assetPerformance?.categories ?? []) {
      if (row.held) realized[row.category] = (realized[row.category] ?? 0) + row.realizedPnl
    }
  }
  const netWorthChange = netWorth(g) - g.ledger.yearOpeningWorth
  const statGrowth = { ...g.stats }
  for (const k of statKeys) statGrowth[k] -= g.ledger.yearOpeningStats[k]
  const performance = assetPerformance(g, g.ledger.yearOpeningPrices, realized)
  const income = annualLines(months.map(b => b.income))
  if (g.ledger.restoredYear || months.some(b => !b.assetPerformance || b.assetPerformance.partialHistory))
    accountForMissingHistory(performance, income)
  return {
    year, monthsCovered: months.length, assetPerformance: performance,
    income, expenses: annualLines(months.map(b => b.expenses)),
    netCashFlow: months.reduce((sum, b) => sum + b.netCashFlow, 0), netWorthChange,
    annualReturnPct: g.ledger.yearOpeningWorth ? netWorthChange / g.ledger.yearOpeningWorth * 100 : 0,
    statGrowth
  }
}
