
import { assetById, assets, categoryById } from '../data/assets'
import type { AssetId, Contributions, Game, Outcome } from '../types/game'
import { round } from './market'

export const INITIAL_CASH = 100_000
export const emptyContributions = (): Contributions => ({ stocks: 0, bonds: 0, commodities: 0, collectibles: 0, property: 0 })
export const amountValid = (value: number) => Number.isSafeInteger(value) && value > 0
export const ruleFor = (id: AssetId) => categoryById[assetById[id].category]
export const holdingValue = (game: Game, id: AssetId) => round((game.positions[id]?.units ?? 0) * game.market[id].price)
export const marketValue = (game: Game) => round(assets.reduce((total, asset) => total + holdingValue(game, asset.id), 0))
export const equity = (game: Game) => round(game.cash + marketValue(game) + (game.properties ?? []).reduce((sum, item) => sum + item.value - item.loan, 0) - game.debt)
export const borrowingLimit = (game: Game) => round(Math.max(0, equity(game) - game.debt))
export const interestRate = (game: Game) => Math.max(0, (game.origin === 'broker' ? .003 : game.contacts.laolu >= 3 ? .014 : .022) - (game.interestDiscount ?? 0))
export const marginWarning = (game: Game) => game.debt > 0 && equity(game) <= game.debt * .25

export function quote(id: AssetId, price: number, lots: number, game?: Pick<Game, 'origin' | 'tradingDiscount'>) {
  const rule = ruleFor(id)
  const units = amountValid(lots) ? lots * rule.units : 0
  const gross = round(price * units)
  const originRate = game?.origin === 'broker' && assetById[id].category === 'stocks' ? rule.rate / 2 : rule.rate
  const rate = originRate * (1 - Math.min(.9, Math.max(0, game?.tradingDiscount ?? 0)))
  const commission = gross > 0 ? Math.max(rule.minimum, round(gross * rate)) : 0
  return { units, gross, commission, cost: round(gross + commission), proceeds: round(gross - commission) }
}

export function maxBuyLots(id: AssetId, cash: number, price: number, game?: Pick<Game, 'origin' | 'tradingDiscount'>) {
  const { units, rate, minimum } = ruleFor(id)
  const perLot = price * units
  let lots = Math.max(0, Math.floor(Math.min((cash - minimum) / perLot, (cash + .005) / (perLot * (1 + rate))) + 1e-8))
  while (lots > 0 && quote(id, price, lots, game).cost > cash) lots--
  return lots
}

export function trade(game: Game, id: AssetId, side: 'buy' | 'sell', lots: number): Outcome {
  const rule = ruleFor(id)
  if (!amountValid(lots)) return { game, message: `请输入正整数${rule.lot}数` }
  const price = game.market[id].price
  const held = game.positions[id] ?? { units: 0, basis: 0 }
  if (side === 'buy' && lots > maxBuyLots(id, game.cash, price, game)) return { game, message: '可用现金不足' }
  if (side === 'sell' && lots > held.units / rule.units) return { game, message: '可卖数量不足' }
  const { units, cost, proceeds } = quote(id, price, lots, game)
  const category = assetById[id].category
  const positions = { ...game.positions }
  if (side === 'buy') {
    positions[id] = { units: held.units + units, basis: round(held.basis + cost) }
    return { game: { ...game, cash: round(game.cash - cost), positions, trades: game.trades + 1 },
      sound: 'buy', message: `买入成交 · ${lots} ${rule.lot}` }
  }
  if (proceeds < 0 && game.cash + proceeds < 0) return { game, message: '可用现金不足以支付最低佣金' }
  const basis = round(held.basis * units / held.units)
  const profit = round(proceeds - basis)
  if (held.units === units) delete positions[id]
  else positions[id] = { units: held.units - units, basis: round(held.basis - basis) }
  const achievements = id === 'crypto' && profit >= 5_000 && !game.achievements.includes('crypto')
    ? [...game.achievements, 'crypto' as const] : game.achievements
  return { game: { ...game, positions, achievements, cash: round(game.cash + proceeds), trades: game.trades + 1,
    realized: { ...game.realized, [category]: round(game.realized[category] + profit) } },
    sound: 'sell', message: `卖出成交 · ${lots} ${rule.lot}` }
}

export function settleFinancing(game: Game, operation: 'borrow' | 'repay', requested: number): Outcome {
  const amount = round(requested)
  const limit = operation === 'borrow' ? borrowingLimit(game) : Math.min(game.cash, game.debt)
  if (!Number.isFinite(amount) || amount <= 0 || amount > limit) return { game, message: '金额无效或超过可用额度' }
  const delta = operation === 'borrow' ? amount : -amount
  return {
    game: { ...game, cash: round(game.cash + delta), debt: round(game.debt + delta), usedLeverage: true },
    sound: operation === 'borrow' ? 'buy' : 'sell', message: operation === 'borrow' ? '融资已到账' : '还款已入账',
  }
}

export function contribution(game: Game) {
  const total = { ...game.realized, bonds: round(game.realized.bonds + game.coupons) }
  for (const { id, category } of assets) {
    const position = game.positions[id]
    if (position) total[category] = round(total[category] + holdingValue(game, id) - position.basis)
  }
  return total
}
