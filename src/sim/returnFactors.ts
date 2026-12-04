import { assets, factorSectors, type Asset } from '../content/assets'
import type { Regime } from '../content/macro'
import { activeBars, BARS_PER_DAY, BARS_PER_SESSION, dateAt, isMarketOpen, sessionAt, TICKS } from './calendar'
import { TOTAL_WEEKS } from './macro'
import { themeForAssetWeek, weeklyBoardPulse } from './themes'
import { weeklyExpectedJump } from './worldEvents'
import { sequence } from './rng'

const assetIndex = Object.fromEntries(assets.map((a, i) => [a.id, i + 1]))
const sectorIndex = new Map(factorSectors.map((s, i) => [s, i]))
const annualGrowth = { growth: .135, value: .045, cyclical: .055, comm: .025, alt: .035, bond: 0 }
/** 市场基准年化校准：将 17 年被动基准标定至 内股 ~15%、外股 ~30% */
const marketAnnualCalibration: Partial<Record<Asset['category'], number>> = {
  cn: 0.005,
  global: 0.22,
}

export function companyAlpha(seed: number, id: string, week: number) {
  // 各阶段的年化 Alpha 均落在 [-6%, +10%]，跨阶段不跳改价格。
  const era = Math.floor(Math.max(0, week) / TOTAL_WEEKS)
  const localWeek = Math.max(0, week) % TOTAL_WEEKS
  const eraSeed = era === 0 ? seed : (seed ^ Math.imul(era, 0x9e3779b1)) >>> 0
  const rng = sequence(eraSeed ^ Math.imul(assetIndex[id], 0x27d4eb2d))
  const initial = -.06 + .16 * rng.next()
  const first = Math.floor((.18 + .30 * rng.next()) * TOTAL_WEEKS)
  const second = rng.next() < .5 ? TOTAL_WEEKS : Math.floor((.56 + .30 * rng.next()) * TOTAL_WEEKS)
  const middle = -.06 + .16 * rng.next()
  const last = -.06 + .16 * rng.next()
  return localWeek < first ? initial : localWeek < second ? middle : last
}

function auctionDrift(seed: number, a: Asset, week: number) {
  if (a.gene !== 'alt' || a.down) return 0
  const { year, month, w } = dateAt(week)
  if (month !== 5 && month !== 11) return 0
  // 春秋拍的成交溢折价按品类与场次抽取，四周逐渐消化同一批成交信号。
  const rng = sequence(seed ^ Math.imul(year * 12 + month, 0x27d4eb2d) ^ sectorIndex.get(a.factorSector)!)
  return (rng.next() - .5) * .10 * (5 - w) / 10
}

function weeklyDrift(seed: number, a: Asset, week: number, price: number, regime: Regime) {
  const stock = a.category === 'cn' || a.category === 'global'
  const annual = annualGrowth[a.gene] + (stock ? companyAlpha(seed, a.id, week) : 0) + (marketAnnualCalibration[a.category] ?? 0)
  const cycle = regime.drift[a.category]
  const sensitivity = a.gene === 'cyclical' ? 1.4 : a.gene === 'value' ? .65 : 1
  let anchor = 0
  if (a.gene === 'bond') anchor = .025 * Math.log(100 / price)
  if (a.gene === 'comm' && a.code !== 'BTC') anchor = .0008 * Math.log(a.price / price)
  // 游戏历每年 12 × 4 周。这里是除息价格漂移，派息由账单另行结算。
  return Math.log1p(annual) / 48 + cycle * sensitivity + anchor + auctionDrift(seed, a, week) - weeklyExpectedJump[a.id]
}

// Box–Muller 成对取样，1-u 避免 log(0)。
function normalStream(rng: ReturnType<typeof sequence>) {
  let spare: number | undefined
  return () => {
    if (spare !== undefined) {
      const value = spare
      spare = undefined
      return value
    }
    const radius = Math.sqrt(-2 * Math.log(1 - rng.next()))
    const angle = 2 * Math.PI * rng.next()
    spare = radius * Math.sin(angle)
    return radius * Math.cos(angle)
  }
}

function drawFactors(seed: number, week: number) {
  const normal = normalStream(sequence(seed ^ 0x7bc98261 ^ Math.imul(week + 1, 0x85ebca6b)))
  const series = () => Float64Array.from({ length: TICKS }, normal)
  const sectors = factorSectors.map(() => {
    const path = series()
    // 夜盘部分承接同日行业消息，跨市场同行在错峰交易时也存在联动。
    for (let i = BARS_PER_SESSION; i < TICKS; i++) {
      if (sessionAt(i) === 'night') path[i] = .6 * path[i - BARS_PER_SESSION] + .8 * path[i]
    }
    return path
  })
  return { cn: series(), global: series(), rates: series(), credit: series(), comm: series(), sectors }
}

// 同一周的只读样本供 52 只资产共用。缓存仅影响成本，试算顺序不影响取样。
let cached: { seed: number; week: number; factors: ReturnType<typeof drawFactors> } | undefined
function factorsAt(seed: number, week: number) {
  if (cached?.seed !== seed || cached.week !== week) cached = { seed, week, factors: drawFactors(seed, week) }
  return cached.factors
}

function loadings(a: Asset) {
  let market = 0, rates = 0, credit = 0, comm = 0, sector = .42
  if (a.category === 'cn' || a.category === 'global') {
    market = a.vol ? a.beta * .0165 / a.vol : 0
    rates = a.gene === 'growth' ? -.30 : -.08
    credit = a.gene === 'cyclical' ? -.24 : -.12
    if (a.sector === '能源' || a.sector === '材料') comm = .24
    if (a.sector === '运输') comm = -.18
  } else if (a.gene === 'bond') {
    const sovereign = a.factorSector === '主权国债'
    market = sovereign ? -.30 : .16
    rates = sovereign ? -.91 * a.beta : -.23
    credit = sovereign ? .40 : -a.beta
    sector = .18
  } else if (a.gene === 'comm') {
    comm = a.code === 'AU9999' ? -.20 : a.beta
    rates = a.code === 'AU9999' ? -a.beta : -.12
  } else {
    sector = a.beta
    rates = a.down ? -.38 : -.10
    market = .16
  }
  const residual = Math.sqrt(Math.max(0, 1 - market ** 2 - rates ** 2 - credit ** 2 - comm ** 2 - sector ** 2))
  return { market, rates, credit, comm, sector, residual }
}

export function factorSteps(seed: number, a: Asset, week: number, price: number, regime: Regime, creditSpread: number) {
  const n = activeBars(a.category)
  const f = factorsAt(seed, week)
  const sector = f.sectors[sectorIndex.get(a.factorSector)!]
  const market = a.category === 'global' ? f.global : f.cn
  const b = loadings(a)
  const rng = sequence(seed ^ 0x36782f01 ^ Math.imul(week + 1, 0x85ebca6b) ^ Math.imul(assetIndex[a.id], 0x9e3779b1))
  const normal = normalStream(rng)
  const drift = weeklyDrift(seed, a, week, price, regime) / n
  // P0-2：周期波动调节（崩盘 ×2、宽松流动性 ×1.3；安全国债/存单保持低波）+ 题材炒作 ×2.5
  const cycleVol = a.gene === 'bond' && !a.risk ? 1 : regime.id === 'crash' ? 2.0 : regime.id === 'liquidity' ? 1.3 : 1
  const theme = a.category === 'cn' ? themeForAssetWeek(seed, a.id, week) : null
  const pulse = a.category === 'cn' ? weeklyBoardPulse(seed, a.id, week) : null
  const sigma = (a.vol * cycleVol * (theme?.volMul ?? 1)) / Math.sqrt(n)
  const steps = Array<number>(TICKS).fill(0)
  for (let i = 0; i < TICKS; i++) {
    if (!isMarketOpen(a.category, sessionAt(i))) continue
    const day = Math.floor(i / BARS_PER_DAY)
    const bar = i % BARS_PER_SESSION
    const u = bar < 2 || bar >= 14 ? 1.35 : bar < 4 || bar >= 12 ? 1 : .85
    // 3% 高波动混合正态。两项分母分别归一化厚尾和 U 型权重的二阶矩。
    const alpha = normal() * (rng.next() < .03 ? 2.6 : 1) / Math.sqrt(.97 + .03 * 2.6 ** 2)
    const common = b.market * market[i] + b.rates * f.rates[i] + b.credit * f.credit[i] +
      b.comm * f.comm[i] + b.sector * sector[i]
    const shock = sigma * u / Math.sqrt((4 * 1.35 ** 2 + 4 + 8 * .85 ** 2) / 16) * (common + b.residual * alpha)
    let extra = 0
    if (theme && theme.phase !== 'none') {
      extra += theme.dayPush(day) / BARS_PER_SESSION
    }
    if (pulse && pulse.day === day) {
      extra += bar < 3 ? (pulse.push * 0.55) / 3 : (pulse.push * 0.45) / (BARS_PER_SESSION - 3)
    }
    steps[i] = Math.expm1(drift + shock + extra) + creditSpread
  }
  return steps
}
