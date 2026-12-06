import { quietLife } from '../lifeLine'
import { beforeAll, describe, expect, it } from 'vitest'
import { assets, factorSectors } from '../../content/assets'
import { BARS_PER_SESSION, TICKS } from '../calendar'
import { TOTAL_WEEKS } from '../macro'
import { confirmStatement, nextDay, tickMarket } from '../market'
import { assetById } from '../model'
import { forecast, tickPrice, weekPlan } from '../prices'
import { companyAlpha } from '../returnFactors'
import { createGame } from '../state'
import { loadArchive, SAVE_KEY } from '../storage'
import { eventDrift, eventsAt, type WorldEvent } from '../worldEvents'

const game = (seed: number) => createGame({ name: '申', origin: 'coder', avatar: 'coder_m', age: 25 }, seed)
const stocks = assets.filter(a => a.category === 'cn' || a.category === 'global')
const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length
const calendar = (seed: number) => Array.from({ length: TOTAL_WEEKS }, (_, w) => eventsAt(seed, w)).flat()

function correlation(x: number[], y: number[]) {
  const mx = mean(x), my = mean(y)
  let xy = 0, xx = 0, yy = 0
  for (let i = 0; i < x.length; i++) {
    xy += (x[i] - mx) * (y[i] - my)
    xx += (x[i] - mx) ** 2
    yy += (y[i] - my) ** 2
  }
  return xy / Math.sqrt(xx * yy)
}

function playCareer(seed: number) {
  const g = game(seed)
  const daily = Object.fromEntries(assets.map(a => [a.id, [] as number[]]))
  let lowest = Infinity, highest = 0
  while (!g.ended) {
    quietLife(g)
    const opens = assets.map(a => g.quotes[a.id].price)
    nextDay(g)
    assets.forEach((a, i) => {
      const q = g.quotes[a.id]
      daily[a.id].push(q.price / opens[i] - 1)
      // 48 点历史覆盖当日所有 16 或 32 根活跃柱。
      for (const p of q.history) {
        lowest = Math.min(lowest, p)
        highest = Math.max(highest, p)
      }
    })
    if (g.pendingStatement) confirmStatement(g)
  }
  expect(g.bills).toHaveLength(206)
  expect(daily.cn1).toHaveLength(4120)
  expect(lowest).toBeGreaterThan(.01)
  expect(highest).toBeLessThan(1e12)
  const multiples = Object.fromEntries(stocks.map(a => [a.id, g.quotes[a.id].price / a.price]))
  return { daily, multiples }
}

describe('四层定价的完整生涯样本', () => {
  let careers: ReturnType<typeof playCareer>[]
  beforeAll(() => { careers = [41, 204, 19].map(playCareer) }, 60_000)

  it('同市场 66 对股票的日收益正相关，同行更强，国债与周期股及高息信用债反向', () => {
    for (const { daily } of careers) {
      for (const market of ['cn', 'global']) {
        const peers = stocks.filter(a => a.category === market)
        const pairs = peers.flatMap((a, i) => peers.slice(i + 1).map(b => correlation(daily[a.id], daily[b.id])))
        expect(pairs).toHaveLength(66)
        expect(mean(pairs)).toBeGreaterThan(.20)
      }
      expect(correlation(daily.cn7, daily.cn8)).toBeGreaterThan(correlation(daily.cn7, daily.cn3) + .12)
      expect(correlation(daily.cn7, daily.fi2)).toBeLessThan(-.04)
      expect(correlation(daily.fi2, daily.fi7)).toBeLessThan(-.03)
    }
  })

  it('同赛道成长龙头随种子变化，十倍走强与负回报均可出现', () => {
    const tech = stocks.filter(a => a.factorSector === '科技与通信')
    const leaders = careers.map(({ multiples }) => {
      const ranked = [...tech].sort((a, b) => multiples[b.id] - multiples[a.id])
      expect(multiples[ranked[0].id]).toBeGreaterThan(10)
      return ranked[0].id
    })
    expect(Math.min(...careers.flatMap(c => Object.values(c.multiples)))).toBeLessThan(1)
    expect(new Set(leaders).size).toBeGreaterThanOrEqual(2)
    expect(new Set(assets.map(a => a.factorSector))).toEqual(new Set(factorSectors))
    expect(factorSectors).toHaveLength(14)
    for (const a of stocks) {
      const path = Array.from({length: TOTAL_WEEKS}, (_, w) => companyAlpha(41, a.id, w))
      expect(new Set(path).size).toBeGreaterThanOrEqual(2)
      expect(new Set(path).size).toBeLessThanOrEqual(3)
      expect(Math.min(...path)).toBeGreaterThanOrEqual(-.06)
      expect(Math.max(...path)).toBeLessThanOrEqual(.10)
      expect(path[0]).not.toBe(companyAlpha(204, a.id, 0))
    }
  })
})

it('公司与产业独立周抽样，206 个月各有一条宏观公告', () => {
  let companies = 0, industries = 0, both = 0
  for (let seed = 0; seed < 12; seed++) {
    const months = Array<number>(206).fill(0)
    for (let w = 0; w < TOTAL_WEEKS; w++) {
      const due = eventsAt(seed, w)
      const layers = new Set(due.map(e => e.layer))
      expect(layers.size).toBe(due.length)
      companies += Number(layers.has('company'))
      industries += Number(layers.has('industry'))
      both += Number(layers.has('company') && layers.has('industry'))
      months[Math.floor(w / 4)] += Number(layers.has('macro'))
    }
    expect(months).toEqual(Array(206).fill(1))
  }
  for (const count of [companies, industries]) expect(Math.abs(count / (12 * TOTAL_WEEKS) - 1/3)).toBeLessThan(.015)
  expect(Math.abs(both / (12 * TOTAL_WEEKS) - 1/9)).toBeLessThan(.01)
})

const cases = calendar(41)
it('股票、比特币与藏品在价格翻倍后保留相同收益路径，债券向面值收敛', () => {
  const g = game(41)
  for (const a of [...stocks, assetById.cm4, assetById.al5]) {
    expect(weekPlan(g, a, 0, 2 * a.price, []).steps).toEqual(weekPlan(g, a, 0, a.price, []).steps)
  }
  const gap = (id: string) => {
    const a = assetById[id]
    return weekPlan(g, a, 0, 2 * a.price, []).steps[0] - weekPlan(g, a, 0, a.price, []).steps[0]
  }
  expect(gap('fi2')).toBeLessThan(gap('cm3'))
  expect(gap('cm3')).toBeLessThan(0)
})

it('升级盘中旧档保留当周报价，稀疏日历切换后的调研逐周兑现', () => {
  const original = game(41)
  tickMarket(original)
  const oldEvent = { ...cases[0], week: 0, triggerTick: 7 }
  original.weekEvents = [oldEvent, { ...oldEvent, week: 1, triggerTick: TICKS + 7 }]
  delete original.factorStartWeek
  const raw = JSON.stringify({version: 2, game: original})
  const g = loadArchive({getItem: k => k === SAVE_KEY ? raw : null, setItem() {}, removeItem() {}}).game!
  expect(g.factorStartWeek).toBe(1)
  expect(g.weekEvents).toEqual([oldEvent, ...eventsAt(g.seed, 1)])
  expect(g.quotes).toEqual(original.quotes)
  const price = g.quotes.cn5.price
  for (const predicted of forecast(g, 'cn5', 5).returns) {
    const w = g.week
    while (w === g.week) {
      nextDay(g)
      if (g.pendingStatement) confirmStatement(g)
    }
    expect(g.quotes.cn5.price / price - 1).toBe(predicted)
  }
})

it('220 类单标与产业冲击按资产风险分级落在指定量级', () => {
  expect(new Set(cases.map(e => e.layer + e.number)).size).toBe(220)
  for (const e of cases.filter(e => e.layer !== 'macro')) {
    for (const a of assets) {
      const magnitude = Math.round(Math.abs(eventDrift(e, a)) * 1e6) / 1e4
      if (!magnitude) continue
      if (a.category === 'fi' && a.id !== 'fi7' && a.id !== 'fi10') {
        expect(magnitude).toBeGreaterThanOrEqual(0.1)
        expect(magnitude).toBeLessThanOrEqual(7)
      } else {
        expect(magnitude).toBeGreaterThanOrEqual(0.5)
        expect(magnitude).toBeLessThanOrEqual(35)
      }
    }
  }
})

const benchmarks: [WorldEvent['layer'], number, string, number][] = [
  ['company', 1, 'cn1', 8], ['company', 25, 'cn7', 11], ['company', 36, 'cn9', 24],
  ['company', 36, 'gl3', -3], ['company', 53, 'gl2', 22], ['company', 58, 'gl3', -21],
  ['company', 78, 'gl8', -32], ['company', 97, 'fi1', 0.85], ['company', 106, 'fi4', 2.6],
  ['company', 127, 'fi11', 0.65], ['company', 130, 'fi12', 0.95], ['company', 136, 'cm2', 9.5],
  ['company', 154, 'al4', 6.5], ['company', 178, 'al12', 11],
  ['industry', 3, 'gl2', 11], ['industry', 13, 'cm2', 8.5], ['industry', 13, 'gl12', -4.5],
  ['macro', 5, 'cn10', 12], ['macro', 5, 'cm3', 5.5], ['macro', 9, 'gl2', 9.5], ['macro', 9, 'cm1', 4],
]
it.each(benchmarks)('%s 案例 %i 在 %s 的净价格冲击精确兑现 %d%%', (layer, number, id, pct) => {
  const g = game(41), a = assetById[id]
  const e = { ...cases.find(e => e.layer === layer && e.number === number && !e.variant)!,
    week: 0, triggerTick: TICKS - 1, session: '盘后' as const }
  let shocked = a.price, control = a.price
  for (let week = 0; week <= 5; week++) {
    // 两条路径使用完全相同的基础因子，以其比值度量事件本身。
    const plan = weekPlan(g, a, week, a.price, [e]), base = weekPlan(g, a, week, a.price, [])
    for (let i = 0; i < TICKS; i++) {
      const t = week * TICKS + i
      shocked = tickPrice(g, a, t, shocked, a.price, plan).price
      control = tickPrice(g, a, t, control, a.price, base).price
    }
  }
  expect((shocked / control - 1) * 100).toBeCloseTo(pct, 8)
})

it('盘首尾两柱的实测波动高于盘中，去除 U 型后个股仍有厚尾', () => {
  const g = game(41), a = assetById.gl5
  const edges: number[] = [], middle: number[] = []
  for (let w = 0; w < 200; w++) {
    const plan = weekPlan(g, a, w, a.price, [])
    plan.steps.forEach((step, i) => {
      if (i % 32 < BARS_PER_SESSION) return
      const bar = i % BARS_PER_SESSION
      if (bar < 2 || bar >= 14) edges.push(Math.log1p(step))
      if (bar >= 4 && bar < 12) middle.push(Math.log1p(step))
    })
  }
  const variance = (xs: number[]) => { const m = mean(xs); return mean(xs.map(x => (x - m) ** 2)) }
  const ratio = Math.sqrt(variance(edges) / variance(middle))
  expect(ratio).toBeGreaterThan(1.45)
  expect(ratio).toBeLessThan(1.75)
  const m = mean(middle)
  expect(mean(middle.map(x => (x - m) ** 4)) / variance(middle) ** 2).toBeGreaterThan(3.15)
})
