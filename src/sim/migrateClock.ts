import { BARS_PER_DAY, BARS_PER_SESSION, DAYS_PER_WEEK, TICKS, sessionAt } from './calendar'
import { assets, type Category } from '../content/assets'
import { assetById } from './model'
import type { Game } from './model'

const oldWeek = BARS_PER_SESSION * DAYS_PER_WEEK
// 先还原 T007 四步周，再统一迁入双盘时间轴。
function expandFourBars(g: Game) {
  const scale = oldWeek / 4
  g.closed = !!g.pendingStatement || g.ended
  g.tick = g.closed ? oldWeek - 1 : g.tick * scale
  for (const q of Object.values(g.quotes)) {
    q.weekOpen = q.open
    q.open = q.price
    q.steps = q.steps.flatMap(step => Array<number>(scale).fill(Math.pow(1 + step, 1 / scale) - 1))
    q.creditSpread /= scale
  }
  for (const e of g.effects) {
    e.start *= scale
    e.until *= scale
    e.rate = Math.pow(1 + e.rate, 1 / scale) - 1
  }
  for (const clue of Object.values(g.insights)) clue.until *= scale
  for (const p of Object.values(g.positions)) {
    for (const f of p.financing) f.until *= scale
    if (p.protection) p.protection.until *= scale
  }
  for (const h of Object.values(g.homes)) {
    if (h.freeUntil) h.freeUntil *= scale
    if (h.protection) h.protection.until *= scale
  }
}

const dayTick = (old: number) => Math.floor(old / BARS_PER_SESSION) * BARS_PER_DAY + old % BARS_PER_SESSION

function activeElapsed(time: number, category: Category) {
  if (category === 'comm') return time
  const complete = Math.floor(time / BARS_PER_DAY) * BARS_PER_SESSION
  const intraday = time % BARS_PER_DAY
  return complete + (category === 'global' ? Math.max(0, intraday - BARS_PER_SESSION) : Math.min(intraday, BARS_PER_SESSION))
}

export function migrateClock(g: Game | null) {
  if (!g) return
  if (g.closed === undefined && g.quotes.cn1?.steps.length === 4) expandFourBars(g)
  if (g.quotes.cn1?.steps.length !== oldWeek) return
  const played = g.tick + Number(g.closed)
  const currentDay = Math.floor(g.tick / BARS_PER_SESSION)
  for (const a of assets) {
    const q = g.quotes[a.id]
    if (q.steps.length !== oldWeek) throw new Error('旧档行情长度不一致')
    const steps = Array<number>(TICKS).fill(0)
    const shocks: Record<number, number> = {}
    for (const [i, step] of q.steps.entries()) {
      const day = dayTick(i)
      if (a.category !== 'global' && a.category !== 'comm') {
        steps[day] = step
        if (q.creditShocks?.[i]) shocks[day] = q.creditShocks[i]
        continue
      }
      const ordinal = Math.floor(i / BARS_PER_SESSION), bar = i % BARS_PER_SESSION
      const consumed = ordinal === currentDay ? played - ordinal * BARS_PER_SESSION : 0
      if (bar < consumed) {
        if (a.category === 'comm') steps[day] = step
        continue
      }
      // 将当日剩余收益铺满夜盘，避免重放已计价的旧柱，也避免迁入后长时间停价。
      const night = ordinal * BARS_PER_DAY + BARS_PER_SESSION
      const remaining = BARS_PER_SESSION - consumed
      const start = Math.floor((bar - consumed) * BARS_PER_SESSION / remaining)
      const end = Math.floor((bar + 1 - consumed) * BARS_PER_SESSION / remaining)
      const logReturn = Math.log1p(step) * (a.category === 'comm' ? .5 : 1)
      if (a.category === 'comm') steps[day] = Math.expm1(logReturn)
      steps.fill(Math.expm1(logReturn / (end - start)), night + start, night + end)
    }
    q.steps = steps
    q.creditShocks = shocks
  }
  const oldNow = g.week * oldWeek + played
  for (const e of g.effects) {
    const category = assetById[e.assetId]?.category
    const remaining = e.until - Math.max(e.start, oldNow)
    const nightOffset = category === 'global' && remaining > 0 && e.until % BARS_PER_SESSION ? BARS_PER_SESSION : 0
    e.start = dayTick(e.start)
    e.until = dayTick(e.until) + nightOffset
    if (category && remaining > 0 && e.rate) {
      const first = Math.max(e.start, dayTick(oldNow))
      const count = activeElapsed(e.until, category) - activeElapsed(first, category)
      if (count > 0) e.rate = Math.expm1(Math.log1p(e.rate) * remaining / count)
    }
  }
  for (const clue of Object.values(g.insights)) clue.until = dayTick(clue.until)
  for (const p of Object.values(g.positions)) {
    for (const f of p.financing) f.until = dayTick(f.until)
    if (p.protection) p.protection.until = dayTick(p.protection.until)
  }
  for (const h of Object.values(g.homes)) {
    if (h.freeUntil) h.freeUntil = dayTick(h.freeUntil)
    if (h.protection) h.protection.until = dayTick(h.protection.until)
  }
  // 旧收盘已经结清整个交易日；账单和持仓按原值继续。
  g.tick = g.closed ? dayTick(played) - 1 : dayTick(g.tick)
  g.session = sessionAt(g.tick)
  g.phase = g.pendingStatement || (g.ended && g.closed && g.tick === TICKS - 1 && g.week % 4 === 3)
    ? 'statement'
    : g.closed && g.tick === TICKS - 1 && g.week % 4 !== 3
      ? 'weekend'
      : g.closed ? 'breakToDay' : 'trading'
}
