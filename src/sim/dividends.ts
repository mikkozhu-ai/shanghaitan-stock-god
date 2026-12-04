import { assets, type Asset } from '../content/assets'
import { regimes } from '../content/macro'
import { dateAt, periodAt } from './macro'
import type { Game } from './model'
import { sequence } from './rng'

type Stock = Asset & { gene: 'value' | 'cyclical' | 'growth' }
const stocks = assets.filter((a): a is Stock => a.gene === 'value' || a.gene === 'cyclical' || a.gene === 'growth')
const policy = {
  value: { cap: .085, sensitivity: .025, noise: .004 },
  cyclical: { cap: .095, sensitivity: .085, noise: .010 },
  growth: { cap: .035, sensitivity: .028, noise: .004 },
}
const quantize = (rate: number, cap: number) => Math.round(Math.min(cap, Math.max(0, rate)) * 1000) / 1000

export function initialDividendRates(saved?: Record<string, number>): Game['dividendRates'] {
  return Object.fromEntries(stocks.map(a => {
    const existing = saved?.[a.id]
    const rate = typeof existing === 'number' && Number.isFinite(existing) && existing >= 0 ? existing : a.dividend ?? 0
    return [a.id, quantize(rate, policy[a.gene].cap)]
  }))
}

export function dividendRate(g: Game, assetId: string): number {
  return g.dividendRates[assetId] ?? 0
}

// 读取十二月最后一周的行情和旧年账本；只替换下一年的利率表。
export function updateAnnualDividends(g: Game, rng: { next(): number } = sequence(g.seed ^ Math.imul(dateAt(g.week).year + 1, 0x85ebca6b))) {
  const regime = regimes[periodAt(g.script, g.week).regime]
  g.dividendRates = Object.fromEntries(stocks.map(a => {
    const current = dividendRate(g, a.id)
    const annualRet = g.quotes[a.id].price / g.ledger.yearOpeningPrices[a.id] - 1
    const { sensitivity, noise, cap } = policy[a.gene]
    const macro = regime.drift[a.category] * .4 - regime.stress * .001
    const board = rng.next() * 2 - 1
    // 极端行情对派息的影响封顶，同时保留向公司常态派息水平的温和回归。
    const performance = Math.max(-1, Math.min(1, annualRet))
    const change = performance * sensitivity + macro + board * noise + ((a.dividend ?? 0) - current) * .20
    let next = current + change
    if (a.gene === 'growth' && current === 0) {
      // 盈利大年才可能首次派息，董事会通常仍优先再投资。
      next = performance > .15 && change > .006 && board > -.35 ? Math.min(.015, Math.max(.005, change)) : 0
    }
    return [a.id, quantize(next, cap)]
  }))
}
