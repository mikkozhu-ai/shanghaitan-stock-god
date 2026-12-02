import { origins } from '../content/origins'
import { assetById, announce, report, type Game, type Position, type Side, type Leverage } from './model'

export const sizes = [.1, .25, .5, 1] as const
export type Size = typeof sizes[number]
export const profit = (p: Position, price: number) => (price - p.entry) * p.qty * (p.side === 'long' ? 1 : -1)
export function netWorth(g: Game) {
  let total = g.cash
  for (const [id, p] of Object.entries(g.positions)) total += p.margin + profit(p, g.quotes[id].price)
  for (const [id, h] of Object.entries(g.homes)) total += g.quotes[id].price - h.loan
  return total
}
const feeRate = (g: Game) => g.perks.fee ? 0 : origins[g.person.origin].fee
const buyFactor = (g: Game, id: string) => g.perks.half === id ? .5 : g.perks.discount === id ? .85 : 1
function consumePurchase(g: Game, id: string) {
  if (g.perks.half === id) delete g.perks.half
  else if (g.perks.discount === id) delete g.perks.discount
}
export function trade(g: Game, id: string, side: Side, lev: Leverage, size: Size) {
  if (g.ended) return
  const a = assetById[id]
  if (!a || a.down || !sizes.includes(size) || ![1, 2, 3].includes(lev)) return announce(g, '委托参数无效')
  if (a.category === 'alt' && (side === 'short' || lev !== 1)) return announce(g, '藏品仅支持现货买入')
  const old = g.positions[id]
  if (old && old.side !== side) return announce(g, '请先平掉反向持仓')
  const price = g.quotes[id].price * (side === 'long' ? buyFactor(g, id) : 1)
  const unit = price * (1 / lev + feeRate(g))
  const qty = Math.floor(g.cash * size / unit)
  if (qty < 1) return announce(g, '可用现金不足一单位，请调整仓位')
  const cost = qty * price
  const margin = cost / lev
  const free = side === 'short' ? 'borrow' : lev === 3 ? 'triple' : lev === 2 ? 'double' : undefined
  const exempt = free && g.perks[free] === id
  const chargeable = exempt ? 0 : side === 'short' ? cost : cost - margin
  const total = qty + (old?.qty ?? 0)
  g.positions[id] = { side, qty: total, entry: (cost + (old ? old.qty * old.entry : 0)) / total,
    margin: (old?.margin ?? 0) + margin, interestBase: (old?.interestBase ?? 0) + chargeable }
  g.cash -= margin + cost * feeRate(g)
  delete g.perks.fee
  if (side === 'long') consumePurchase(g, id)
  if (exempt) delete g.perks[free]
  report(g, a.name + (side === 'long' ? ' 买入 ' : ' 融券卖出 ') + qty + ' 单位')
}
export function closePosition(g: Game, id: string, forced = false) {
  if (g.ended) return
  const p = g.positions[id]
  if (!p) return announce(g, '当前标的没有持仓')
  const price = g.quotes[id].price
  const pnl = profit(p, price)
  const protectedMargin = forced && g.perks.shield
  g.cash += p.margin + (protectedMargin ? 0 : pnl) - price * p.qty * feeRate(g)
  if (protectedMargin) delete g.perks.shield
  delete g.perks.fee
  delete g.positions[id]
  report(g, assetById[id].name + (protectedMargin ? ' 护盾返还保证金' : forced ? ' 触及维持保证金，强制平仓' : ' 已平仓') + ' · 浮盈亏 ' + Math.round(pnl))
}
export function checkMargins(g: Game) {
  for (const [id, p] of Object.entries(g.positions)) {
    if ((p.side === 'short' || p.entry * p.qty > p.margin + .01) &&
        p.margin + profit(p, g.quotes[id].price) <= p.margin * .22) closePosition(g, id, true)
  }
}
export function buyHome(g: Game, id: string, mortgage: boolean) {
  if (g.ended) return
  const a = assetById[id]
  if (!a?.down || g.homes[id]) return announce(g, '当前房产无法重复购买')
  const price = g.quotes[id].price * buyFactor(g, id)
  const down = mortgage ? a.down - (g.perks.down === id ? .1 : 0) : 1
  const payment = price * (down + feeRate(g))
  if (g.cash < payment) return announce(g, '现金不足以支付房款与佣金')
  const loan = price * (1 - down)
  g.homes[id] = { basis: price, loan, principal: loan / 240 }
  g.cash -= payment
  delete g.perks.fee
  if (mortgage && g.perks.down === id) delete g.perks.down
  consumePurchase(g, id)
  report(g, a.name + (mortgage ? ' 已办理二十年等额本金按揭' : ' 已全款交割'))
}
export function sellHome(g: Game, id: string) {
  if (g.ended) return
  const home = g.homes[id]
  if (!home) return announce(g, '尚未持有此房产')
  const proceeds = g.quotes[id].price * (1 - feeRate(g)) - home.loan
  if (g.cash + proceeds < 0 && proceeds < 0) return announce(g, '现金不足以结清贷款差额')
  g.cash += proceeds
  delete g.homes[id]
  delete g.perks.fee
  report(g, assetById[id].name + ' 卖出交割，贷款已结清')
}
