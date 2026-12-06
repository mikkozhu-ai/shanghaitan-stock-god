import { quietLife } from '../lifeLine'
import { describe, expect, it } from 'vitest'
import { assets } from '../../content/assets'
import { origins, type OriginId } from '../../content/origins'
import { roster } from '../../content/roster'
import { generateNpcSignal } from '../intel/rumor'
import { clock, maxCards, type Game } from '../model'
import { confirmStatement, jumpToNextEvent, nextDay, nextMonth, openNextSession, tickMarket } from '../market'
import { replaceCard } from '../minigameFlow'
import { sequence } from '../rng'
import { createGame, titleFor } from '../state'
import { closePosition, netWorth, trade } from '../trading'
import { themeSchedule } from '../themes'

const SEEDS = [7, 19, 41, 73, 107]
const ORIGINS = Object.keys(origins) as OriginId[]
const CN_ASSETS = assets.filter(a => a.category === 'cn')
const TRADABLE = assets.filter(a => !a.down)

function median(values: number[]) {
  const s = [...values].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2
}

function makeGame(origin: OriginId, seed: number, totalMonths?: number): Game {
  const o = origins[origin]
  return createGame({ origin, name: '测', age: o.defaultAge, avatar: o.avatars.m }, seed, totalMonths)
}

function runIdle17Years(origin: OriginId, seed: number) {
  const g = makeGame(origin, seed)
  while (!g.ended) {
    quietLife(g)
    if (g.pendingStatement) confirmStatement(g)
    else nextMonth(g)
  }
  return {
    worth: netWorth(g),
    multiple: netWorth(g) / g.startingWorth,
    title: titleFor(g),
    g,
  }
}

function runMonkey17Years(seed: number) {
  const g = makeGame('coder', seed)
  const rng = sequence(seed ^ 0x55aa33cc)
  while (!g.ended) {
    quietLife(g)
    g.commissions = []
    if (g.pendingCard) {
      replaceCard(g, null)
      continue
    }
    if (g.pendingStatement) {
      confirmStatement(g)
      continue
    }
    // 每周随机平一个仓，再随机挑一只标的做多/做空 25%
    for (const id of Object.keys(g.positions)) {
      if (rng.next() < 0.5) closePosition(g, id)
    }
    const target = TRADABLE[Math.floor(rng.next() * TRADABLE.length)]
    const side = rng.next() < 0.5 ? 'long' : 'short'
    if (!g.positions[target.id]) trade(g, target.id, side, 1, 0.25)
    for (let d = 0; d < 5 && !g.ended && !g.pendingStatement; d++) nextDay(g)
  }
  return netWorth(g) / g.startingWorth
}

function runInformed17Years(seed: number) {
  const g = makeGame('coder', seed)
  const snapshots: number[] = []
  // 模拟一个经营人脉、严格按人物传闻与题材风向做 25% 仓位交易的玩家
  const reliableNpcs = roster.filter(n => ['r02', 'g01', 'p01', 'p03', 'p04'].includes(n.id))
  for (const n of reliableNpcs) g.contacts[n.id] = 3

  while (!g.ended) {
    quietLife(g)
    if (g.pendingCard) {
      replaceCard(g, null)
      continue
    }
    if (g.pendingStatement) {
      const months = g.bills.length + 1
      if ([36, 60, 120].includes(months)) snapshots.push(g.reputation)
      confirmStatement(g)
      continue
    }
    const now = clock(g)
    // 到期或反方向的仓位平掉
    for (const id of Object.keys(g.positions)) {
      const pos = g.positions[id]
      const active = g.signals.filter(
        s => s.assetId === id && s.until > now && !s.calm && s.direction !== 0 && (s.source === 'npc' || s.timingLabel?.includes('题材')),
      )
      if (!active.length || active.every(s => (s.direction > 0 ? 'long' : 'short') !== pos.side)) {
        closePosition(g, id)
      }
    }
    // 每周一跟进题材风向并向熟识人物打听 1~2 条风声，按方向建 25% 仓
    if (g.tick === 0) {
      for (const sig of g.signals) {
        if (sig.until <= now || sig.calm || sig.direction === 0 || !sig.timingLabel?.includes('题材')) continue
        const a = assets.find(x => x.id === sig.assetId)
        if (!a || a.down) continue
        if (!g.positions[sig.assetId] && Object.keys(g.positions).length < 3) {
          trade(g, sig.assetId, sig.direction > 0 ? 'long' : 'short', 1, 0.25)
        }
      }
      for (let i = 0; i < 2; i++) {
        const npc = reliableNpcs[(g.week + i) % reliableNpcs.length]
        const { signal: sig } = generateNpcSignal(g, npc.id, 'rumor')
        if (!sig || sig.calm || sig.direction === 0 || sig.strength < 2) continue
        const a = assets.find(x => x.id === sig.assetId)
        if (!a || a.down) continue
        const side = sig.direction > 0 ? 'long' : 'short'
        if (!g.positions[sig.assetId] && Object.keys(g.positions).length < 3) {
          trade(g, sig.assetId, side, 1, 0.25)
        }
      }
    }
    nextDay(g)
  }
  if (process.env.SHGS_BALANCE_REPORT) console.log('按情报交易', seed, snapshots.join(' / '))
  return { multiple: netWorth(g) / g.startingWorth, snapshots }
}

const yieldTick = () => new Promise<void>(r => setImmediate(r))

describe('T025 数值平衡与爽点验收', () => {
  const banned = new Set(['浦江新贵', '外滩大鳄', '陆家嘴股神', '沪上首富'])
  let coderIdleMedian = 0

  it.each(ORIGINS)('1. %s 躺平 17 年的 5-seed 中位数倍数在 1.5x ~ 3.0x，且拿不到浦江新贵及以上称号', async origin => {
    const results = []
    for (const s of SEEDS) {
      results.push(runIdle17Years(origin, s))
      await yieldTick()
    }
    const med = median(results.map(r => r.multiple))
    console.log('默认生涯',origin,med)
    if (origin === 'coder') coderIdleMedian = med
    expect(med, `${origin} 躺平中位数倍数=${med.toFixed(2)}`).toBeGreaterThanOrEqual(1.5)
    expect(med, `${origin} 躺平中位数倍数=${med.toFixed(2)}`).toBeLessThanOrEqual(3.0)
    for (const r of results) {
      expect(banned.has(r.title), `${origin} 躺平竟然拿到 ${r.title}`).toBe(false)
    }
  }, 120000)

  it('2. 猴子策略（每周随机买卖）的 5-seed 中位数与躺平相差在 ±30% 以内', async () => {
    const idleMed = coderIdleMedian || median(SEEDS.map(s => runIdle17Years('coder', s).multiple))
    const monkeyResults = []
    for (const s of SEEDS) {
      monkeyResults.push(runMonkey17Years(s))
      await yieldTick()
    }
    const monkeyMed = median(monkeyResults)
    const ratio = monkeyMed / idleMed
    expect(ratio, `monkey=${monkeyMed.toFixed(2)} vs idle=${idleMed.toFixed(2)}`).toBeGreaterThanOrEqual(0.7)
    expect(ratio, `monkey=${monkeyMed.toFixed(2)} vs idle=${idleMed.toFixed(2)}`).toBeLessThanOrEqual(1.3)
  }, 120000)

  it('3. 知情策略（严格按人物传闻方向、每次 25% 仓位）的 5-seed 中位数 ≥ ×10', async () => {
    const informedResults: ReturnType<typeof runInformed17Years>[] = []
    for (const s of SEEDS) {
      informedResults.push(runInformed17Years(s))
      await yieldTick()
    }
    const [third, fifth, tenth] = [0, 1, 2].map(i => median(informedResults.map(r => r.snapshots[i])))
    expect(third).toBeGreaterThanOrEqual(25)
    expect(third).toBeLessThanOrEqual(45)
    expect(fifth).toBeGreaterThanOrEqual(40)
    expect(fifth).toBeLessThanOrEqual(70)
    expect(tenth).toBeGreaterThanOrEqual(70)
    const informedMed = median(informedResults.map(r => r.multiple))
    expect(informedMed, `informed median=${informedMed.toFixed(2)}`).toBeGreaterThanOrEqual(10)
  }, 120000)

  it('4. 内股单日 |涨跌| > 5% 比例在 2%~4%，≥ 90% 的周出现过涨停或跌停，且比特币日均涨跌约 3%', () => {
    let cnDays = 0
    let cnOver5 = 0
    let totalWeeks = 0
    let limitWeeks = 0
    const btcDaily: number[] = []

    for (const seed of SEEDS) {
      const g = makeGame('coder', seed)
      let weekHadLimit = false
      let lastWeek = g.week
      const prev: Record<string, number> = Object.fromEntries(assets.map(a => [a.id, g.quotes[a.id].price]))
      while (g.week < 96 && !g.ended) {
        quietLife(g)
        if (g.pendingStatement) {
          confirmStatement(g)
          continue
        }
        if (g.closed) {
          openNextSession(g)
          continue
        }
        tickMarket(g)
        for (const a of CN_ASSETS) {
          if (g.quotes[a.id].limitState) weekHadLimit = true
        }
        if (g.closed && g.session === 'night') {
          for (const a of CN_ASSETS) {
            const p = g.quotes[a.id].price
            const ret = Math.abs(p / prev[a.id] - 1) * 100
            prev[a.id] = p
            cnDays++
            if (ret > 5) cnOver5++
          }
          const btc = g.quotes.cm4.price
          btcDaily.push(Math.abs(btc / prev.cm4 - 1) * 100)
          prev.cm4 = btc
        }
        if (g.week !== lastWeek) {
          totalWeeks++
          if (weekHadLimit) limitWeeks++
          weekHadLimit = false
          lastWeek = g.week
        }
      }
    }

    const over5Pct = (cnOver5 / cnDays) * 100
    const limitWeekPct = (limitWeeks / totalWeeks) * 100
    const btcMean = btcDaily.reduce((s, v) => s + v, 0) / btcDaily.length
    expect(over5Pct, `cn over5=${over5Pct.toFixed(2)}%`).toBeGreaterThanOrEqual(2)
    expect(over5Pct, `cn over5=${over5Pct.toFixed(2)}%`).toBeLessThanOrEqual(4)
    expect(limitWeekPct, `limitWeekPct=${limitWeekPct.toFixed(1)}%`).toBeGreaterThanOrEqual(90)
    expect(btcMean, `btcMean=${btcMean.toFixed(2)}%`).toBeGreaterThanOrEqual(2)
    expect(btcMean, `btcMean=${btcMean.toFixed(2)}%`).toBeLessThanOrEqual(4.5)
  }, 60000)

  it('5. 神童到 22 岁选择默认大厂去向获得收入，躺平终局净资产为正且在 1.5x ~ 3.0x', () => {
    const g = makeGame('prodigy', 41)
    let incomeAt21 = -1
    let incomeAt22 = -1
    while (!g.ended) {
      quietLife(g)
      if (g.pendingStatement) {
        if (g.person.age === 21) { incomeAt21 = g.pendingStatement.income.salary; expect(g.pendingStatement.income.allowance).toBe(330) }
        if (g.person.age === 22 && incomeAt22 < 0) { incomeAt22 = g.pendingStatement.income.salary; expect(g.pendingStatement.income.allowance).toBe(0) }
        confirmStatement(g)
      } else {
        nextMonth(g)
      }
    }
    expect(incomeAt21).toBe(0)
    expect(incomeAt22).toBeGreaterThan(0)
    expect(netWorth(g)).toBeGreaterThan(0)
    expect(netWorth(g) / g.startingWorth).toBeGreaterThanOrEqual(1.5)
    expect(netWorth(g) / g.startingWorth).toBeLessThanOrEqual(3.0)
  }, 30000)

  it('P0-2/P1/P2 新机制：涨跌停顺延连板、题材预告、里程碑解锁、平仓评语卡、空仓快进与自定义局数', () => {
    // 自定义 5 年局（60 个月）
    const g5 = makeGame('coder', 7, 60)
    expect(g5.totalMonths).toBe(60)
    while (!g5.ended) {
      quietLife(g5)
      if (g5.pendingStatement) confirmStatement(g5)
      else nextMonth(g5)
    }
    expect(g5.bills.length).toBe(60)

    // 题材炒作计划存在且有 1 周前预告
    const sched = themeSchedule(7)
    expect(sched.length).toBeGreaterThan(20)
    expect(sched[0].hypeWeeks).toBeGreaterThanOrEqual(2)

    // 涨停锁死与顺延连板
    const g = makeGame('coder', 7)
    const cn1 = g.quotes.cn1
    const open = cn1.open
    cn1.steps[g.tick] = 0.16
    tickMarket(g)
    expect(cn1.limitState).toBe('up')
    expect(cn1.price).toBeCloseTo(open * 1.1, 4)
    expect(cn1.carryShock).toBeGreaterThan(0.04)

    // 里程碑解锁：100 万手牌 3 -> 4，1 亿沪上首富
    expect(maxCards(g)).toBe(3)
    g.cash = 1_200_000
    tickMarket(g)
    expect(g.unlockedMilestones).toContain(1_000_000)
    expect(maxCards(g)).toBe(4)

    // 平仓生成结算小卡与评语
    trade(g, 'cn2', 'long', 1, 0.25)
    g.quotes.cn2.price *= 1.15
    closePosition(g, 'cn2')
    expect(g.lastClose?.assetId).toBe('cn2')
    expect(g.lastClose?.retPct).toBeGreaterThan(10)
    expect(g.lastClose?.title.length).toBeGreaterThan(0)

    // 空仓快进到下个事件
    const gJump = makeGame('coder', 19)
    const before = clock(gJump)
    jumpToNextEvent(gJump)
    expect(clock(gJump)).toBeGreaterThan(before)

    // 1 亿称号 = 沪上首富
    const gRich = makeGame('coder', 7)
    gRich.cash = 120_000_000
    expect(titleFor(gRich)).toBe('沪上首富')
  })
})
