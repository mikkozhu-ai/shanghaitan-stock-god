import { TICKS, hasPassive, assetById, announce, clock, report, type Game, type Position, type Side, type Leverage } from './model'
import { commission, financeFactor, train } from './stats'

export const sizes = [.1, .25, .5, 1] as const
export type Size = typeof sizes[number]
export const profit = (p: Position, price: number) => (price - p.entry) * p.qty * (p.side === 'long' ? 1 : -1)
export function netWorth(g: Game) {
  let total = g.cash
  for (const [id, p] of Object.entries(g.positions)) total += p.margin + profit(p, g.quotes[id].price)
  for (const [id, h] of Object.entries(g.homes)) total += g.quotes[id].price - h.loan
  return total
}
export function feeRate(g: Game, id: string, selling = false) {
  const a = assetById[id]
  // 滑点按成交金额折算至交割费用，免佣票豁免两项费用。
  const slippage = a.down ? 0 : a.vol * .012
  let rate = commission(g) + slippage
  if (hasPassive(g, 'stockFees') && ['cn', 'global'].includes(a.category)) rate *= .85
  if (hasPassive(g, 'foreignDesk') && a.category === 'global') rate *= .6
  if (hasPassive(g, 'consumerDesk') && a.category === 'cn' && a.sector === '白酒消费') rate *= .7
  if (hasPassive(g, 'cryptoDesk') && id === 'cm4') rate *= .5
  if (hasPassive(g, 'auction') && a.category === 'alt' && !a.down) rate *= .5
  if (hasPassive(g, 'artDesk') && selling && a.sector === '高端画作') rate *= .7
  return rate
}
export function settleProtection(g: Game, id: string) {
  const p = g.positions[id], holding = p ?? g.homes[id], cover = holding?.protection
  if (!cover) return
  const loss = Math.max(0, (cover.price - g.quotes[id].price) * cover.qty * (p?.side === 'short' ? -1 : 1))
  const amount = loss * cover.rate
  g.cash += amount
  g.ledger.trading += amount
  delete holding.protection
}
export function beginProtection(g: Game, id: string) {
  const p = g.positions[id]
  const holding = p ?? g.homes[id]
  if (!holding) return
  const shield = g.effects.find(e => e.id === 'shield' && e.until > clock(g))
  const put = g.effects.find(e => e.id === 'put' && e.assetId === id && e.until > clock(g))
  const medical = hasPassive(g, 'medicalCover') && p?.side === 'long' && assetById[id].sector === '创新医药'
  const rate = shield ? 1 : put ? .5 : medical ? .1 : 0
  if (rate) holding.protection = { price: g.quotes[id].price, qty: p?.qty ?? 1, rate, until: Math.min((Math.floor(clock(g) / TICKS) + 1) * TICKS, shield?.until ?? put?.until ?? Infinity) }
}
export function weeklyInterest(g: Game, p: Position) {
  const base = p.interestBase - p.financing.reduce((v, f) => v + (f.until > clock(g) ? f.amount : 0), 0)
  return Math.max(0, base) * (p.side === 'short' ? .004 * (hasPassive(g, 'shortDesk') ? .5 : 1) : .005) * financeFactor(g) / 4
}
export function trade(g: Game, id: string, side: Side, lev: Leverage, size: Size, order?: { factor?: number; units?: number; free?: boolean }) {
  if (g.ended) return false
  const a = assetById[id], old = g.positions[id]
  if (!a || a.down || !sizes.includes(size) || ![1, 2, 3].includes(lev) || !['long', 'short'].includes(side) ||
    (old && old.side !== side)) {
    announce(g, '委托参数或持仓方向不符'); return false
  }
  const factor = side === 'long' ? (order?.factor ?? (g.perks.artDiscount === id ? .9 : 1)) * (a.sector === '绝版卡牌' && hasPassive(g, 'cardPrice') ? .97 : 1) : 1
  const price = g.quotes[id].price * factor
  const rate = (order?.free || g.perks.fee) ? 0 : feeRate(g, id)
  const minFee = rate && a.sector === '主权国债' && !hasPassive(g, 'bondFee') ? 1 : 0
  const budget = g.cash * size
  const qty = order?.units ?? Math.floor(Math.min(budget / (price * (1 / lev + rate)), (budget - minFee) * lev / price))
  const cost = qty * price, margin = cost / lev, fee = Math.max(minFee, cost * rate)
  if (!Number.isSafeInteger(qty) || qty < 1 || margin + fee > g.cash + .000001) { announce(g, '现金不足一单位'); return false }
  if (old) settleProtection(g, id)
  const amount = side === 'short' ? cost : cost - margin
  const waiver = lev === 3 && g.perks.triple === id ? 'triple' : lev === 2 && g.perks.double === id ? 'double' :
    side === 'short' && g.perks.borrow === id ? 'borrow' : undefined
  const financing = [...(old?.financing ?? [])]
  if (waiver) {
    financing.push({ amount, until: clock(g) + (waiver === 'triple' ? 6 : 4) * TICKS, relaxedMargin: waiver === 'triple' ? margin : 0 })
    delete g.perks[waiver]
  }
  const total = qty + (old?.qty ?? 0)
  g.positions[id] = {
    side, qty: total, entry: old ? (cost + old.qty * old.entry) / total : price, margin: (old?.margin ?? 0) + margin,
    interestBase: (old?.interestBase ?? 0) + amount, financing, openingFees: (old?.openingFees ?? 0) + fee
  }
  g.cash -= margin + fee
  g.ledger.fees += fee
  if (!order?.free) delete g.perks.fee
  if (side === 'long' && g.perks.artDiscount === id && !order?.factor) delete g.perks.artDiscount
  beginProtection(g, id)
  if (a.category === 'comm') g.milestones.commodityTrades++
  if (a.category === 'fi') {
    const value = Object.entries(g.positions).reduce((v, [key, p]) => v + (assetById[key].coupon && p.side === 'long' ? p.qty * g.quotes[key].price : 0), 0)
    g.milestones.fiPeak = Math.max(g.milestones.fiPeak, value)
  }
  train(g, { wealth: 2 })
  report(g, a.name + (side === 'long' ? ' 买入 ' : ' 融券卖出 ') + qty + ' 单位')
  return true
}
export function closePosition(g: Game, id: string, forced = false, free = false) {
  const p = g.positions[id]
  if (g.ended || !p) return
  settleProtection(g, id)
  const a = assetById[id], price = g.quotes[id].price
  let pnl = profit(p, price)
  if (pnl > 0 && p.side === 'short' && hasPassive(g, 'shortDesk')) pnl *= 1.08
  if (pnl > 0 && p.side === 'long' && a.category === 'cn' && ['动力电池与光伏', '半导体与AI算力'].includes(a.sector)) {
    if (hasPassive(g, 'techDesk')) pnl *= 1.06
    g.milestones.techProfit += pnl
  }
  if (a.category === 'global' && pnl > 0) g.milestones.foreignProfit += pnl
  const fee = free ? 0 : price * p.qty * feeRate(g, id, true)
  g.cash += p.margin + pnl - fee
  g.ledger.trading += pnl
  g.ledger.fees += fee
  delete g.positions[id]
  report(g, a.name + (forced ? ' 触及维持保证金，强制平仓' : ' 已平仓') + ' · 盈亏 ' + Math.round(pnl))
}
export function checkMargins(g: Game) {
  for (const [id, p] of Object.entries(g.positions)) {
    if (p.side === 'long' && p.entry * p.qty <= p.margin + .01) continue
    const relax = p.financing.reduce((s, f) => s + (f.until > clock(g) ? f.relaxedMargin : 0), 0)
    const line = (p.margin - .5 * relax) * .22 * (hasPassive(g, 'commodityMargin') && assetById[id].category === 'comm' ? .85 : 1)
    const cover = p.protection
    const insured = cover ? Math.max(0, (cover.price - g.quotes[id].price) * cover.qty * (p.side === 'long' ? 1 : -1)) * cover.rate : 0
    if (p.margin + profit(p, g.quotes[id].price) + insured <= line) closePosition(g, id, true)
  }
}
export function buyHome(g: Game, id: string, mortgage: boolean, factor = 1) {
  const a = assetById[id]
  if (g.ended || !a?.down || g.homes[id]) return false
  const concession = mortgage && (g.perks.down === id || g.perks.familyCheque === id)
  const price = g.quotes[id].price * Math.min(factor, g.perks.auctionHome === id ? .8 : 1)
  const down = mortgage ? a.down - (concession ? .1 : 0) - (hasPassive(g, 'developer') ? .05 : 0) : 1
  const fee = concession || g.perks.fee ? 0 : price * feeRate(g, id)
  const payment = price * down + fee
  if (g.cash < payment) { announce(g, '现金不足以支付房款与佣金'); return false }
  const loan = price * (1 - down)
  g.homes[id] = { basis: price, loan, principal: loan / 240, freeUntil: mortgage && g.perks.familyCheque === id ? clock(g) + 12 * TICKS : 0 }
  beginProtection(g, id)
  g.cash -= payment; g.ledger.fees += fee
  delete g.perks.fee
  if (factor >= .8 && g.perks.auctionHome === id) delete g.perks.auctionHome
  if (concession) {
    if (g.perks.down === id) delete g.perks.down
    if (g.perks.familyCheque === id) delete g.perks.familyCheque
  }
  train(g, { wealth: 10 })
  report(g, a.name + ' 已完成交割')
  return true
}
export function sellHome(g: Game, id: string) {
  const h = g.homes[id]
  if (g.ended || !h) return
  const price = g.quotes[id].price, fee = price * feeRate(g, id, true)
  if (g.cash + price - fee - h.loan < 0) return announce(g, '现金不足以结清贷款')
  settleProtection(g, id)
  g.cash += price - fee - h.loan
  g.ledger.trading += price - h.basis
  g.ledger.fees += fee
  delete g.homes[id]
  report(g, assetById[id].name + ' 卖出交割，贷款已结清')
}
