import type { Asset } from '../content/assets'
import { clock, report, type Game } from './model'
import { closePosition, profit } from './trading'

export function runCardOrders(g: Game, a: Asset) {
  const id = a.id, q = g.quotes[id], time = clock(g)
  const p = g.positions[id]
  if (p && (p.stopUntil ?? 0) > time && profit(p, q.price) <= -.08 * p.entry * p.qty + 1e-9) {
    closePosition(g, id)
    report(g, a.name + ' 触及 −8% 止损线，已自动平仓')
  }
}
