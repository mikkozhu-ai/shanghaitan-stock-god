import { TICKS } from './calendar'
import type { Game } from './model'

// T007 每周四步。保留剩余计划的复合收益及已入账的交易。
export function migrateClock(g: Game | null) {
  if (!g || g.closed !== undefined || g.quotes.cn1?.steps.length !== 4) return
  const scale = TICKS / 4
  g.closed = !!g.pendingStatement || g.ended
  g.tick = g.closed ? TICKS - 1 : g.tick * scale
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
