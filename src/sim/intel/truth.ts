import { assets, type Asset } from '../../content/assets'
import { regimes, type Regime } from '../../content/macro'
import { intelTuning } from '../../content/intelTuning'
import { activeBars, isMarketOpen, sessionAt, TICKS } from '../calendar'
import { periodAt, TOTAL_WEEKS, type Period } from '../macro'
import { assetById, clock, type Clue, type Game } from '../model'
import { forecast, tickPrice, weekPlan } from '../prices'
import { companyAlpha } from '../returnFactors'
import { eventDrift, eventsAt, type WorldEvent } from '../worldEvents'

const annualGrowth: Record<Asset['gene'], number> = {
  growth: 0.135,
  value: 0.045,
  cyclical: 0.055,
  comm: 0.025,
  alt: 0.035,
  bond: 0,
}

export function strengthFor(pct: number): 0 | 1 | 2 | 3 {
  const abs = Math.abs(pct)
  if (abs < intelTuning.flatThreshold) return 0
  if (abs < intelTuning.tier2Threshold) return 1
  if (abs < intelTuning.tier3Threshold) return 2
  return 3
}

export function nonZeroStrength(pct: number): 1 | 2 | 3 {
  const s = strengthFor(pct)
  return s === 0 ? 1 : s
}

export function directionFor(pct: number): 1 | -1 | 0 {
  if (Math.abs(pct) < intelTuning.flatThreshold) return 0
  return pct > 0 ? 1 : -1
}

export function tierArrows(direction: 1 | -1 | 0, strength: 1 | 2 | 3): string {
  if (direction === 0) return '◆ 持平'
  return (direction > 0 ? '▲' : '▼').repeat(strength)
}

export interface UpcomingEventHit {
  event: WorldEvent
  assetId: string
  drift: number
  direction: 1 | -1
  strength: 1 | 2 | 3
  triggerTick: number
}

/** 真相层：未来 N 周内影响指定标的的事件（只读，不消耗随机流） */
export function upcomingEvents(g: Game, assetIds: readonly string[], weeks: number): UpcomingEventHit[] {
  const now = clock(g)
  const horizon = now + Math.max(1, weeks) * TICKS
  const startWeek = g.week
  const endWeek = Math.min(TOTAL_WEEKS - 1, g.week + Math.ceil(weeks))
  const hits: UpcomingEventHit[] = []
  for (let w = startWeek; w <= endWeek; w++) {
    for (const event of eventsAt(g.seed, w)) {
      if (event.triggerTick < now || event.triggerTick >= horizon) continue
      let bestId = ''
      let bestDrift = 0
      for (const id of assetIds) {
        const a = assetById[id]
        if (!a) continue
        const d = eventDrift(event, a)
        if (Math.abs(d) > Math.abs(bestDrift)) {
          bestDrift = d
          bestId = id
        }
      }
      if (!bestId || bestDrift === 0) continue
      hits.push({
        event,
        assetId: bestId,
        drift: bestDrift,
        direction: bestDrift > 0 ? 1 : -1,
        strength: nonZeroStrength(bestDrift),
        triggerTick: event.triggerTick,
      })
    }
  }
  hits.sort((a, b) => Math.abs(b.drift) - Math.abs(a.drift) || a.triggerTick - b.triggerTick)
  return hits
}

export interface FundamentalTruth {
  expectedReturn: number
  direction: 1 | -1 | 0
  strength: 1 | 2 | 3
  alpha: number
  regimeId: string
}

/** 真相层：未来 N 周的预期基本面漂移（成长 + 公司 Alpha + 周期，不含随机噪声） */
export function fundamental(g: Game, assetId: string, weeks: number): FundamentalTruth {
  const a = assetById[assetId]
  const startWeek = g.week
  const count = Math.max(1, Math.min(weeks, TOTAL_WEEKS - startWeek))
  const stock = a.category === 'cn' || a.category === 'global'
  const sensitivity = a.gene === 'cyclical' ? 1.4 : a.gene === 'value' ? 0.65 : 1
  let sumDrift = 0
  let sumAlpha = 0
  for (let i = 0; i < count; i++) {
    const w = startWeek + i
    const regime = regimes[periodAt(g.script, w).regime]
    const alpha = stock ? companyAlpha(g.seed, a.id, w) : 0
    const annual = annualGrowth[a.gene] + alpha
    const creditDrag = -(a.risk ?? 0) * regime.stress * 0.18
    sumDrift += Math.log1p(annual) / 48 + regime.drift[a.category] * sensitivity + creditDrag
    sumAlpha += alpha
  }
  const expectedReturn = Math.expm1(sumDrift)
  const dir = directionFor(expectedReturn)
  return {
    expectedReturn,
    direction: dir,
    strength: nonZeroStrength(expectedReturn),
    alpha: sumAlpha / count,
    regimeId: regimeAt(g, startWeek).regime.id,
  }
}

export interface CreditRiskTruth {
  hasDefault: boolean
  defaultWeeks: number[]
  firstDefaultWeek?: number
}

/** 真相层：未来 N 周内是否发生减记或违约 */
export function creditRisk(g: Game, assetId: string, weeks: number): CreditRiskTruth {
  const clue = forecast(g, assetId, weeks)
  return {
    hasDefault: clue.defaults.length > 0,
    defaultWeeks: clue.defaults,
    firstDefaultWeek: clue.defaults[0],
  }
}

export interface ExactReturnTruth {
  clue: Clue
  totalReturn: number
  prices: number[]
  maxDrawdown: number
  maxAdverseShort: number
  defaults: number[]
}

/** 真相层：未来 N 周的精确收益、路径与最大回撤（不消耗任何随机流） */
export function exactReturn(g: Game, assetId: string, weeks: number): ExactReturnTruth {
  const clue = forecast(g, assetId, weeks)
  const a = assetById[assetId]
  const q = g.quotes[assetId]
  let price = q.price
  let open = q.weekOpen
  const prices = [price]
  let peak = price
  let trough = price
  let maxDrawdown = 0
  let maxAdverseShort = 0
  const maxWeek = Math.min(g.week + weeks, TOTAL_WEEKS)
  for (let week = g.week; week < maxWeek; week++) {
    const first = week === g.week ? g.tick + Number(g.closed) : 0
    if (week !== g.week) open = price
    const plan = week === g.week ? q : weekPlan(g, a, week, price)
    for (let i = first; i < TICKS; i++) {
      const time = week * TICKS + i
      if (!isMarketOpen(a.category, sessionAt(time))) continue
      const result = tickPrice(g, a, time, price, open, plan)
      price = result.price
      if (price > peak) peak = price
      if (price < trough) trough = price
      const dd = peak > 0 ? (peak - price) / peak : 0
      if (dd > maxDrawdown) maxDrawdown = dd
      const advShort = trough > 0 ? (price - trough) / trough : 0
      if (advShort > maxAdverseShort) maxAdverseShort = advShort
    }
    prices.push(price)
  }
  return {
    clue,
    totalReturn: clue.returns.at(-1) ?? 0,
    prices,
    maxDrawdown,
    maxAdverseShort,
    defaults: clue.defaults,
  }
}

/** 真相层：指定周所处的宏观周期 */
export function regimeAt(g: Game, week: number): { period: Period; regime: Regime; index: number } {
  const clamped = Math.max(0, Math.min(TOTAL_WEEKS - 1, week))
  const period = periodAt(g.script, clamped)
  return { period, regime: regimes[period.regime], index: period.regime }
}

/** 计算标的在当前周期下顺风/逆风 */
export function regimeWindFor(g: Game, assetId: string, week = g.week): '顺风' | '逆风' | '中性' {
  const a = assetById[assetId]
  const { regime } = regimeAt(g, week)
  const drift = regime.drift[a.category]
  if (a.risk && a.risk >= 0.01 && regime.stress >= 0.5) return '逆风'
  if (drift >= 0.0025) return '顺风'
  if (drift <= -0.002) return '逆风'
  return '中性'
}

export function activeAssetsIn(ids: readonly string[]): Asset[] {
  return ids.map(id => assetById[id]).filter((a): a is Asset => Boolean(a))
}

export function barsPerDayFor(category: Asset['category']): number {
  return activeBars(category) / 5
}

export function allAssetIds(): string[] {
  return assets.map(a => a.id)
}
