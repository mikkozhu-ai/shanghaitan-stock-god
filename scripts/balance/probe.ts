import { quietLife } from '../../src/sim/lifeLine'
﻿import { createGame, reduceGame } from '../../src/sim/state'
import { assets } from '../../src/content/assets'
import { netWorth } from '../../src/sim/trading'
import { TICKS, BARS_PER_DAY } from '../../src/sim/calendar'

const pct = (a: number[], p: number) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(p * (s.length - 1))] }
const out: Record<string, unknown> = {}
const daily: Record<string, number[]> = {}
const weekly: Record<string, number[]> = {}
let incomeMonths: number[] = []
for (const seed of [11, 22, 33]) {
  let g = createGame({ origin: 'coder', avatar: 'coder_m' as never, name: 't', age: 27 }, seed)
  const startCash = g.cash
  let lastMonthCash = g.cash
  const prevDay: Record<string, number> = {}, prevWeek: Record<string, number> = {}
  for (const a of assets) { prevDay[a.id] = g.quotes[a.id].price; prevWeek[a.id] = g.quotes[a.id].price }
  let lastWeek = g.week
  for (let d = 0; d < 5 * 4 * 24; d++) { // ~24 months
    quietLife(g)
    g = reduceGame(g, { type: 'nextDay' } as never)
    while (g.pendingStatement) {
      incomeMonths.push(g.cash - lastMonthCash)
      g = reduceGame(g, { type: 'CONFIRM_STATEMENT' } as never)
      lastMonthCash = g.cash
    }
    if (g.ended) break
    for (const a of assets) {
      const p = g.quotes[a.id].price
      ;(daily[a.category] ??= []).push(Math.abs(p / prevDay[a.id] - 1) * 100)
      prevDay[a.id] = p
    }
    if (g.week !== lastWeek) {
      for (const a of assets) { const p = g.quotes[a.id].price; (weekly[a.category] ??= []).push(Math.abs(p / prevWeek[a.id] - 1) * 100); prevWeek[a.id] = p }
      lastWeek = g.week
    }
  }
  out['seed' + seed] = { startCash, endCash: g.cash, worth: netWorth(g), week: g.week, energy: g.energy, hands: g.hands, inbox: g.inbox.length }
}
for (const k of Object.keys(daily)) out['daily|' + k] = { mean: +(daily[k].reduce((s, v) => s + v, 0) / daily[k].length).toFixed(2), p90: +pct(daily[k], .9).toFixed(2), p99: +pct(daily[k], .99).toFixed(2), over5: +(daily[k].filter(v => v > 5).length / daily[k].length * 100).toFixed(2) }
for (const k of Object.keys(weekly)) out['weekly|' + k] = { mean: +(weekly[k].reduce((s, v) => s + v, 0) / weekly[k].length).toFixed(2), p90: +pct(weekly[k], .9).toFixed(2) }
out.monthlyCashDelta = { mean: Math.round(incomeMonths.reduce((s, v) => s + v, 0) / incomeMonths.length), n: incomeMonths.length }
out.TICKS = TICKS; out.BARS_PER_DAY = BARS_PER_DAY
console.log(JSON.stringify(out, null, 1))

