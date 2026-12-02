import { assets } from '../content/assets'
import { regimes } from '../content/macro'
import { origins } from '../content/origins'
import { sequence } from './rng'
import { TICKS, type Game, type Quote } from './model'
import { periodAt, stamp, TOTAL_WEEKS, dateAt } from './macro'
import { checkMargins } from './trading'
import { settleMonth } from './billing'

export function recordPrice(q: Quote, price: number) {
  q.price = Math.max(.01, Math.min(1e12, price))
  q.history = [...q.history.slice(-39), q.price]
}
export function outlook(g: Game, id: string) {
  const q = g.quotes[id]
  const end = q.steps.slice(g.tick).reduce((p, r) => p * (1 + r), q.price)
  const pct = (end / q.price - 1) * 100
  return (pct >= 0 ? '看涨 +' : '看跌 ') + pct.toFixed(2) + '%'
}
export function prepareWeek(g: Game) {
  const rng = sequence(g.marketRng)
  const regime = regimes[periodAt(g.script, g.week).regime]
  for (const a of assets) {
    const q = g.quotes[a.id]
    q.insight = ''
    const risk = a.risk ?? 0
    q.defaultLoss = rng.next() < risk * regime.stress ? .10 + rng.next() * .27 : 0
    const reversion = Math.log(a.price / q.price) * (a.coupon ? .025 : .009)
    const drift = regime.drift[a.category] + reversion - risk * regime.stress * .18
    q.steps = Array.from({ length: TICKS }, () => drift / TICKS + (rng.next() - .5) * a.vol)
    if (q.defaultLoss) q.steps[TICKS - 1] -= q.defaultLoss
  }
  const picks = assets.filter(a => a.category === origins[g.person.origin].wind)
  const pick = picks[Math.floor(rng.next() * picks.length)]
  g.quotes[pick.id].insight = outlook(g, pick.id)
  g.marketRng = rng.state
  if (g.week % 4 === 0) g.news.push({ week: g.week, text: regime.name + ' · 出身风向关注' + pick.name + '，' + g.quotes[pick.id].insight })
}
export function tickMarket(g: Game) {
  if (g.ended || g.table) return
  for (const a of assets) {
    const q = g.quotes[a.id]
    if (g.tick === 0) q.open = q.price
    recordPrice(q, q.price * (1 + q.steps[g.tick]))
    if (g.tick === TICKS - 1 && q.defaultLoss) g.news.push({ week: g.week, text: a.name + ' 发生信用违约减记 ' + Math.round(q.defaultLoss * 100) + '%' })
  }
  checkMargins(g)
  if (++g.tick < TICKS) return
  g.tick = 0
  const leader = assets.reduce((best, a) => Math.abs(g.quotes[a.id].price / g.quotes[a.id].open - 1) >
    Math.abs(g.quotes[best.id].price / g.quotes[best.id].open - 1) ? a : best)
  const pct = (g.quotes[leader.id].price / g.quotes[leader.id].open - 1) * 100
  g.news.push({ week: g.week, text: '周度异动 · ' + leader.name + (pct >= 0 ? ' 上涨 ' : ' 下跌 ') + Math.abs(pct).toFixed(2) + '%' })
  if (g.week % 4 === 3) settleMonth(g)
  if (g.week === TOTAL_WEEKS - 1) {
    g.ended = true
    g.news.push({ week: g.week, text: stamp(g.week) + ' 全市场收盘' })
    return
  }
  g.week++
  if (dateAt(g.week).month === 1 && g.week % 4 === 0) g.person.age++
  g.rested = false
  prepareWeek(g)
}
export function nextMonth(g: Game) {
  if (g.ended || g.table) return
  const month = Math.floor(g.week / 4)
  while (!g.ended && Math.floor(g.week / 4) === month) tickMarket(g)
}
