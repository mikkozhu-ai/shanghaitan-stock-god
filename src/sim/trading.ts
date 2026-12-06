import { recordRelationship } from './relationships'
import { passiveAmount } from './model'
import { recordClose } from './reputation'
import { TICKS, active, hasPassive, assetById, announce, clock, report, type Game, type Position, type Side, type Leverage } from './model'
import type { Category } from '../content/assets'
import { tradeTitleFor } from '../content/tradeTitles'
import { activeSignalsFor } from './intel/signals'
import { checkAchievements, grantAchievement, progressCommissions } from './bonds'
import { commission, feeFactor, financeFactor } from './stats'
import { BARS_PER_DAY, marketClosure } from './calendar'
import { assetLiquidity, marketImpactRate } from './liquidity'

export function canExecute(g: Game, id: string) {
  const message = marketClosure(assetById[id].category, g)
  if (message) announce(g, message)
  return !message
}

export const sizes = [.1, .25, .5, 1] as const
export type Size = typeof sizes[number]
export const acceptsBlockEntry = (category: Category) => category === 'cn' || category === 'global' || category === 'comm'
export const profit = (p: Position, price: number) => (price - p.entry) * p.qty * (p.side === 'long' ? 1 : -1)
function bookTrade(g: Game, id: string, pnl: number) {
  const category = assetById[id].category
  g.ledger.trading += pnl
  g.ledger.realizedByCat[category] = (g.ledger.realizedByCat[category] ?? 0) + pnl
}
export function netWorth(g: Game) {
  let total = g.cash
  for (const [id, p] of Object.entries(g.positions)) total += p.margin + profit(p, g.quotes[id].price)
  for (const [id, h] of Object.entries(g.homes)) total += g.quotes[id].price - h.loan
  return total
}
export function feeRate(g: Game, id: string, selling = false, notional = 0) {
  const a = assetById[id]
  const impact = notional > 0 ? marketImpactRate(a, notional, g.quotes[id]?.price ?? a.price) : 0
  if (active(g, 'vipSeat', id)) return impact * .5
  // 滑点按成交金额折算至交割费用，大单超过免冲击门槛时叠加平方根盘口冲击，免佣票豁免基础费用。
  const slippage = a.down ? 0 : a.vol * .012
  let rate = commission(g) + slippage * feeFactor(g)
  if (hasPassive(g, 'stockFees') && ['cn', 'global'].includes(a.category)) rate *= 1 - passiveAmount(g, 'stockFees')
  if (hasPassive(g, 'foreignDesk') && a.category === 'global') rate *= 1 - passiveAmount(g, 'foreignDesk')
  if (hasPassive(g, 'consumerDesk') && a.category === 'cn' && ['食品饮料', '零售'].includes(a.sector)) rate *= 1 - passiveAmount(g, 'consumerDesk')
  if (hasPassive(g, 'cryptoDesk') && id === 'cm4') rate *= 1 - passiveAmount(g, 'cryptoDesk')
  if (hasPassive(g, 'auction') && a.category === 'alt' && !a.down) rate *= 1 - passiveAmount(g, 'auction')
  if (hasPassive(g, 'artDesk') && selling && a.sector === '高端画作') rate *= 1 - passiveAmount(g, 'artDesk')
  return rate + impact
}
export function settleProtection(g: Game, id: string) {
  const p = g.positions[id], holding = p ?? g.homes[id], cover = holding?.protection
  if (!cover) return
  const loss = Math.max(0, (cover.price - g.quotes[id].price) * cover.qty * (p?.side === 'short' ? -1 : 1))
  const shield = cover.rate === .6 ? g.effects.find(e => e.id === 'shield') : undefined
  const amount = Math.min(loss * cover.rate, shield?.budget ?? Infinity)
  if (shield?.budget !== undefined) shield.budget -= amount
  g.cash += amount
  bookTrade(g, id, amount)
  delete holding.protection
}
export function beginProtection(g: Game, id: string) {
  const p = g.positions[id]
  const holding = p ?? g.homes[id]
  if (!holding) return
  const shield = g.effects.find(e => e.id === 'shield' && e.until > clock(g))
  const put = g.effects.find(e => e.id === 'put' && e.assetId === id && e.until > clock(g))
  const medical = hasPassive(g, 'medicalCover') && p?.side === 'long' && ['医药医疗', '医药'].includes(assetById[id].sector)
  const rate = shield && (shield.budget ?? 0) > 0 ? .6 : put ? .5 : medical ? passiveAmount(g, 'medicalCover') : 0
  if (rate) holding.protection = { price: g.quotes[id].price, qty: p?.qty ?? 1, rate, until: Math.min((Math.floor(clock(g) / TICKS) + 1) * TICKS, shield?.until ?? put?.until ?? Infinity) }
}
export function weeklyInterest(g: Game, p: Position, assetId?: string) {
  if (p.side === 'short' && active(g, 'vipSeat', 'global')) return 0
  if (p.side === 'short' && assetId && active(g, 'shortList', assetId)) return 0
  const base = p.interestBase - p.financing.reduce((v, f) => v + (f.until > clock(g) ? f.amount : 0), 0)
  return Math.max(0, base) * (p.side === 'short' ? .004 * (1 - passiveAmount(g, 'shortDesk')) : .005) * financeFactor(g) / 4
}
export function quoteOrder(g: Game, id: string, side: Side, lev: Leverage, size: Size, order?: { factor?: number; units?: number; free?: boolean }) {
  const a = assetById[id]
  const blockEntry = g.perks.blockEntry === id && acceptsBlockEntry(a.category)
  const free = blockEntry || order?.free
  let factor = 1
  if (blockEntry) factor = .95
  else if (side === 'long') {
    factor = order?.factor ?? 1
    if (a.sector === '绝版卡牌' && hasPassive(g, 'cardPrice')) factor *= 1 - passiveAmount(g, 'cardPrice')
  }
  const marketPrice = g.quotes[id].price
  const price = marketPrice * factor
  const baseRate = (free || g.perks.fee) ? 0 : feeRate(g, id)
  const minFee = baseRate && a.sector === '主权国债' && !hasPassive(g, 'bondFee') ? feeFactor(g) : 0
  const liq = assetLiquidity(a, marketPrice)
  const existingValue = g.positions[id] ? g.positions[id].qty * marketPrice : 0
  const remainingCap = a.down ? Infinity : Math.max(0, liq.positionCap - existingValue)
  const maxCapQty = a.down ? Infinity : Math.floor(remainingCap / price)
  const budget = g.cash * size
  const calcQty = (rate: number) =>
    Math.max(0, Math.floor(Math.min(budget / (price * (1 / lev + rate)), (budget - minFee) * lev / price)))

  let qty = order?.units ?? calcQty(baseRate)
  let capped = false
  if (!a.down && qty > maxCapQty) {
    qty = maxCapQty
    capped = true
  }
  const impactMul = active(g, 'vipSeat', id) ? .5 : 1
  let impactRate = (!free && !a.down) ? marketImpactRate(a, qty * price, marketPrice) * impactMul : 0
  if (order?.units === undefined && impactRate > 0) {
    for (let k = 0; k < 3; k++) {
      const nextQty = Math.min(maxCapQty, calcQty(baseRate + impactRate))
      if (nextQty === qty) break
      qty = nextQty
      impactRate = marketImpactRate(a, qty * price, marketPrice) * impactMul
    }
  }
  const cost = qty * price, margin = cost / lev
  const fee = free ? 0 : Math.max(minFee, cost * (baseRate + impactRate))
  return {
    blockEntry, free, price, qty, cost, margin, fee,
    impactRate, positionCap: liq.positionCap, remainingCap, capped, tierLabel: liq.tierLabel,
  }
}
export function trade(g: Game, id: string, side: Side, lev: Leverage, size: Size, order?: { factor?: number; units?: number; free?: boolean }) {
  if (g.ended) return false
  const a = assetById[id], old = g.positions[id]
  if (a && !canExecute(g, id)) return false
  if (!a || a.down || !sizes.includes(size) || ![1, 2, 3].includes(lev) || !['long', 'short'].includes(side) ||
    (old && old.side !== side)) {
    announce(g, '委托参数或持仓方向不符'); return false
  }
  const { blockEntry, free, price, qty, cost, margin, fee, capped, positionCap } = quoteOrder(g, id, side, lev, size, order)
  if (qty < 1 && capped) {
    announce(g, `${a.name} 已达单标的持仓上限（¥${Math.round(positionCap / 10000)}万），请分散配置其他标的`)
    return false
  }
  if (!Number.isSafeInteger(qty) || qty < 1 || margin + fee > g.cash + .000001) { announce(g, '现金不足一单位'); return false }
  if (old) settleProtection(g, id)
  const amount = side === 'short' ? cost : cost - margin
  const financing = [...(old?.financing ?? [])]
  const total = qty + (old?.qty ?? 0)
  const dir = side === 'long' ? 1 : -1
  const npcSig = old
    ? undefined
    : activeSignalsFor(g, id, clock(g)).reverse().find(s => (s.source === 'npc' || s.source === 'field') && s.direction === dir && s.sourceId)
  g.positions[id] = {
    ...old, side, qty: total, entry: old ? (cost + old.qty * old.entry) / total : price, margin: (old?.margin ?? 0) + margin,
    interestBase: (old?.interestBase ?? 0) + amount, financing, openingFees: (old?.openingFees ?? 0) + fee,
    openedAt: old?.openedAt ?? clock(g),
    signalId: old?.signalId ?? npcSig?.id,
    signalNpcId: old?.signalNpcId ?? (npcSig?.source === 'npc' ? npcSig.sourceId : undefined),
    peakPct: old?.peakPct ?? 0,
    troughPct: old?.troughPct ?? 0,
  }
  if (active(g, 'godMode', id)) {
    g.positions[id].godMode = true
    g.positions[id].godQty = (old?.godQty ?? 0) + qty
    g.positions[id].godCost = (old?.godCost ?? 0) + cost
  }
  g.cash -= margin + fee
  g.ledger.realizedByCat[a.category] ??= 0
  g.ledger.fees += fee
  if (blockEntry) delete g.perks.blockEntry
  if (!free) delete g.perks.fee
  beginProtection(g, id)
  if (a.category === 'comm') g.milestones.commodityTrades++
  if (a.category === 'fi') {
    const value = Object.entries(g.positions).reduce((v, [key, p]) => v + (assetById[key].coupon && p.side === 'long' ? p.qty * g.quotes[key].price : 0), 0)
    g.milestones.fiPeak = Math.max(g.milestones.fiPeak, value)
  }
  g.ledger.hadTrade = true
  report(g, a.name + (side === 'long' ? ' 买入 ' : ' 融券卖出 ') + qty + ' 单位')
  progressCommissions(g, { type: 'tickCheck' })
  return true
}
function recordSignalProfit(g: Game, holding: {signalId?: string; signalNpcId?: string}, profit: number) {
  const signal = holding.signalId && g.signals.find(s => s.id === holding.signalId)
  if (signal) signal.attributedProfit = (signal.attributedProfit ?? 0) + profit
  if (profit > 0 && holding.signalNpcId && holding.signalId) recordRelationship(g,holding.signalNpcId,{ signal: holding.signalId })
}
export function closePosition(g: Game, id: string, forced: boolean | 'debt' = false, free = false, units?: number) {
  const p = g.positions[id]
  if (g.ended || !p || (forced !== 'debt' && !canExecute(g, id))) return
  const qty = units ?? p.qty
  if (!Number.isSafeInteger(qty) || qty < 1 || qty > p.qty) return
  const share = qty / p.qty
  settleProtection(g, id)
  const a = assetById[id], price = g.quotes[id].price
  const godProfit = ((p.godQty ?? 0) * price - (p.godCost ?? 0)) * (p.side === 'long' ? 1 : -1)
  let pnl = (profit(p, price) + Math.max(0, godProfit)) * share
  if (pnl > 0 && p.side === 'short' && hasPassive(g, 'shortDesk')) pnl *= 1 + passiveAmount(g, 'shortDesk', 'shortProfit')
  if (pnl > 0 && p.side === 'long' && a.category === 'cn' && ['硬件', '制造业', '软件'].includes(a.sector)) {
    if (hasPassive(g, 'techDesk')) pnl *= 1 + passiveAmount(g, 'techDesk')
    g.milestones.techProfit += pnl
  }
  if (a.category === 'global' && pnl > 0) g.milestones.foreignProfit += pnl
  const fee = free ? 0 : price * qty * feeRate(g, id, true, price * qty)
  g.cash += p.margin * share + pnl - fee
  bookTrade(g, id, pnl)
  g.ledger.fees += fee
  const holdDays = Math.max(1, Math.ceil((clock(g) - (p.openedAt ?? clock(g))) / BARS_PER_DAY))
  const retPct = p.entry * qty > 0 ? (pnl / (p.entry * qty)) * 100 : 0
  const title = tradeTitleFor(retPct, holdDays, p.peakPct ?? retPct, p.troughPct ?? retPct)
  g.ledger.hadTrade = true
  const netProfit = pnl - fee - p.openingFees * share
  if (netProfit > 0 && !g.outing.profitable.includes(id)) g.outing.profitable.push(id)
  recordSignalProfit(g,p,netProfit)
  const previousWin = g.ledger.bigWin
  const bigWin = recordClose(g, netProfit, forced === true)
  g.ledger.trades ??= []
  g.ledger.trades.push({ assetId: id, assetName: a.name, side: p.side, pnl, retPct, holdDays })
  if (!free) {
    g.lastClose = {
      id: g.noticeId + 1,
      assetId: id,
      assetName: a.name,
      side: p.side,
      holdDays,
      retPct,
      pnl,
      title,
      bigWin,
    }
    grantAchievement(g, 'ach_first_trade')
    if (pnl > 0) {
      grantAchievement(g, 'ach_first_win')
      if (p.side === 'short') grantAchievement(g, 'ach_short_win')
      if (id === 'cm4') grantAchievement(g, 'ach_btc_win')
      if (bigWin) grantAchievement(g, 'ach_big_win')
      progressCommissions(g, { type: 'profitableClose' })
    }
    checkAchievements(g)
  }
  if (qty === p.qty) delete g.positions[id]
  else {
    const keep = 1 - share
    p.qty -= qty
    p.margin *= keep
    p.interestBase *= keep
    p.openingFees *= keep
    if (p.godQty !== undefined) p.godQty *= keep
    if (p.godCost !== undefined) p.godCost *= keep
    p.financing = p.financing.map(f => ({ ...f, amount: f.amount * keep, relaxedMargin: f.relaxedMargin * keep }))
    beginProtection(g, id)
  }
  if (bigWin && !previousWin) g.worthHistory.push({week:g.week, worth:Math.round(netWorth(g)), event:'一战成名 · '+assetById[id].name})
  report(g, a.name + (forced === 'debt' ? ' 负债变现' : forced ? ' 触及维持保证金，强制平仓' : g.positions[id] ? ' 已减仓' : ' 已平仓') + ' · 盈亏 ' + Math.round(pnl))
}
export function checkMargins(g: Game) {
  for (const [id, p] of Object.entries(g.positions)) {
    if (marketClosure(assetById[id].category, g)) continue
    if (p.side === 'long' && p.entry * p.qty <= p.margin + .01) continue
    const relax = p.financing.reduce((s, f) => s + (f.until > clock(g) ? f.relaxedMargin : 0), 0)
    const line = (p.margin - .5 * relax) * .22 * (hasPassive(g, 'commodityMargin') && assetById[id].category === 'comm' ? 1 - passiveAmount(g, 'commodityMargin') : 1)
    const cover = p.protection
    const insured = cover ? Math.max(0, (cover.price - g.quotes[id].price) * cover.qty * (p.side === 'long' ? 1 : -1)) * cover.rate : 0
    const protection = cover?.rate === .6 ? Math.min(insured, g.effects.find(e => e.id === 'shield')?.budget ?? 0) : insured
    if (p.margin + profit(p, g.quotes[id].price) + protection > line || (p.marginSafeUntil ?? 0) > clock(g)) continue
    closePosition(g, id, true)
  }
}
export function buyHome(g: Game, id: string, mortgage: boolean, factor = 1) {
  const a = assetById[id]
  if (g.ended || !a?.down || !canExecute(g, id) || g.homes[id]) return false
  const hasFamily = mortgage && g.perks.familyCheque === id
  const hasDown = mortgage && g.perks.down === id
  const concession = hasFamily || hasDown
  const price = g.quotes[id].price * factor
  const baseDown = hasFamily ? a.down * 0.5 : a.down - (hasDown ? .1 : 0)
  const down = mortgage ? Math.max(.05, baseDown - passiveAmount(g, 'developer')) : 1
  const fee = concession || g.perks.fee ? 0 : price * feeRate(g, id)
  const payment = price * down + fee
  if (g.cash < payment) { announce(g, '现金不足以支付房款与佣金'); return false }
  const loan = price * (1 - down)
  const sig = activeSignalsFor(g,id).reverse().find(s => s.source === 'npc' && s.direction === 1 && s.sourceId)
  g.homes[id] = { signalId: sig?.id, signalNpcId: sig?.sourceId, openingFees: fee, godMode: active(g, 'godMode', id), basis: price, loan, principal: loan / 240, freeUntil: hasFamily ? clock(g) + 60 * BARS_PER_DAY : 0 }
  beginProtection(g, id)
  g.cash -= payment; g.ledger.fees += fee
  g.ledger.realizedByCat[a.category] ??= 0
  if (!concession) delete g.perks.fee
  if (hasDown) delete g.perks.down
  if (hasFamily) delete g.perks.familyCheque
  g.ledger.hadTrade = true
  report(g, a.name + ' 已完成交割')
  return true
}
export function sellHome(g: Game, id: string) {
  const h = g.homes[id]
  if (g.ended || !h || !canExecute(g, id)) return
  const price = g.quotes[id].price, fee = price * feeRate(g, id, true)
  const bonus = h.godMode ? Math.max(0, price - h.basis) : 0
  if (g.cash + price - fee - h.loan < 0) return announce(g, '现金不足以结清贷款')
  settleProtection(g, id)
  g.cash += price - fee - h.loan + bonus
  g.ledger.hadTrade = true
  const netProfit = price - h.basis + bonus - fee - (h.openingFees ?? 0)
  if (netProfit > 0 && !g.outing.profitable.includes(id)) g.outing.profitable.push(id)
  recordSignalProfit(g,h,netProfit)
  recordClose(g,netProfit,false)
  bookTrade(g, id, price - h.basis + bonus)
  g.ledger.fees += fee
  delete g.homes[id]
  report(g, assetById[id].name + ' 卖出交割，贷款已结清')
}
