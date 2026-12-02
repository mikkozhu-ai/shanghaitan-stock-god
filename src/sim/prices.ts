import { assets, type Asset } from '../content/assets'
import { regimes } from '../content/macro'
import { hasPassive, assetById, clock, TICKS, type Game, type Quote, type Clue } from './model'
import { periodAt, TOTAL_WEEKS } from './macro'
import { sequence } from './rng'
import { applies, eventDrift, eventsAt, type WorldEvent } from './worldEvents'

import { HISTORY_LIMIT } from './calendar'

export const clampPrice = (p: number) => Math.max(.01, Math.min(1e12, p))
export function recordPrice(q: Quote, price: number, newBar = true) {
  q.price = clampPrice(price)
  if (!newBar) {
    q.history[q.history.length - 1] = q.price
    return
  }
  if (q.history.length >= HISTORY_LIMIT) q.history.shift()
  q.history.push(q.price)
}
const index = Object.fromEntries(assets.map((a, i) => [a.id, i + 1]))
export function weekPlan(g: Game, a: Asset, week: number, price: number, events: WorldEvent[]) {
  const regime = regimes[periodAt(g.script, week).regime]
  const rng = sequence(g.seed ^ Math.imul(week + 1, 0x85ebca6b) ^ Math.imul(index[a.id], 0x9e3779b1))
  const risk = a.risk ?? 0
  let defaultLoss = rng.next() < risk * regime.stress ? .10 + rng.next() * .27 : 0
  let creditSpread = -risk * regime.stress * .18
  let drift = regime.drift[a.category] + Math.log(a.price / price) * (a.coupon ? .025 : .009) + creditSpread
  for (const e of events) {
    let d = eventDrift(e, a)
    if (d < 0 && hasPassive(g, 'legalCover') && e.title.includes('监管')) d *= .6
    if (d > 0 && hasPassive(g, 'auction') && e.title.includes('拍')) d *= 1.15
    if (risk && e.layer !== 'macro' && d < 0) creditSpread += d
    drift += d
    if (e.defaultLoss && applies(e, a)) defaultLoss = Math.max(defaultLoss, e.defaultLoss)
  }
  const volatility = a.vol * Math.sqrt(12 / TICKS)
  const steps = Array.from({ length: TICKS }, () => drift / TICKS + (rng.next() - .5) * volatility)
  return { steps, defaultLoss, creditSpread: creditSpread === 0 ? 0 : creditSpread / TICKS }
}
export function tickPrice(g: Game, id: string, time: number, price: number, open: number, step: number, loss: number, creditSpread: number) {
  if (!g.effects.length) {
    const creditLoss = time % TICKS === TICKS - 1 ? loss : 0
    return { price: clampPrice(price * (1 + step - creditLoss)), loss: creditLoss }
  }
  const effects = g.effects.filter(e => e.assetId === id && e.start <= time && e.until > time)
  const insured = effects.some(e => e.id === 'coupon')
  const creditLoss = time % TICKS === TICKS - 1 && !insured ? loss : 0
  let end = price * (1 + step - creditLoss - (insured ? creditSpread : 0))
  for (const e of effects) end *= 1 + e.rate
  if (effects.some(e => e.id === 'floor')) end = Math.max(end, open)
  return { price: clampPrice(end), loss: creditLoss }
}
// 试算从当前 tick 开始，复用实际逐跳定价，且不消耗牌局/社交随机流。
export function forecast(g: Game, id: string, weeks: number): Clue {
  const a = assetById[id], q = g.quotes[id]
  let price = q.price, open = q.weekOpen
  const returns: number[] = [], defaults: number[] = []
  for (let week = g.week; week < Math.min(g.week + weeks, TOTAL_WEEKS); week++) {
    const first = week === g.week ? g.tick + Number(g.closed) : 0
    if (week !== g.week) open = price
    const plan = week === g.week ? q : weekPlan(g, a, week, price, eventsAt(g.seed, week))
    for (let i = first; i < TICKS; i++) {
      const result = tickPrice(g, id, week * TICKS + i, price, open, plan.steps[i], plan.defaultLoss, plan.creditSpread)
      price = result.price
      if (result.loss) defaults.push(week)
    }
    returns.push(price / q.price - 1)
  }
  const pct = (returns.at(-1) ?? 0) * 100
  return {
    assetId: id, week: g.week, untilWeek: g.week + returns.length - 1, returns, defaults,
    keyword: (pct >= 0 ? '看涨 +' : '看跌 ') + pct.toFixed(2) + '%'
  }
}
export function track(g: Game, c: Clue, text = c.keyword) {
  g.insights[c.assetId] = { until: (c.untilWeek + 1) * TICKS, text }
  g.quotes[c.assetId].insight = text
}
export function addEffect(g: Game, id: string, assetId: string, weeks: number, totalReturn = 0) {
  const start = clock(g), duration = weeks * TICKS
  g.effects = g.effects.filter(e => e.id !== id || e.assetId !== assetId)
  g.effects.push({ id, assetId, start, until: start + duration, rate: Math.pow(1 + totalReturn, 1 / duration) - 1 })
}
