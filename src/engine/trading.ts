import type { Game, Outcome, StockId } from '../types/game'
import { round } from './market'

export const INITIAL_CASH = 10000
export const LOT_SIZE = 10
export const fee = (gross: number) => gross > 0 ? Math.max(1, round(gross * .002)) : 0
export const amountValid = (value: number) => Number.isSafeInteger(value) && value > 0
export const marketValue = (game: Game) => round((Object.keys(game.positions) as StockId[]).reduce(
  (total, id) => total + (game.positions[id]?.shares ?? 0) * game.stocks[id].price, 0))
export const equity = (game: Game) => round(game.cash + marketValue(game) - game.debt)
export const borrowingLimit = (game: Game) => Math.floor(Math.max(0, equity(game) - game.debt))
export const interestRate = (game: Game) => game.contacts.uncle >= 3 ? .01 : .015
export const marginWarning = (game: Game) => game.debt > 0 && equity(game) <= game.debt * .25

export function quote(price: number, lots: number) {
  const shares = amountValid(lots) ? lots * LOT_SIZE : 0
  const gross = round(price * shares)
  const commission = fee(gross)
  return { shares, gross, commission, cost: round(gross + commission), proceeds: round(gross - commission) }
}

export function maxBuyLots(cash: number, price: number) {
  let lots = Math.floor(cash / (price * LOT_SIZE))
  // Price times a lot is at least ¥15; even for large accounts this estimate is within one lot.
  lots = Math.min(lots, Math.floor(cash / (price * LOT_SIZE * 1.002)) + 1)
  while (lots > 0 && quote(price, lots).cost > cash) lots--
  return lots
}

export function trade(game: Game, id: StockId, side: 'buy' | 'sell', lots: number): Outcome {
  if (!amountValid(lots)) return { game, message: '请输入正整数手数' }
  const price = game.stocks[id].price
  const held = game.positions[id] ?? { shares: 0, basis: 0 }
  if (side === 'buy' && lots > maxBuyLots(game.cash, price)) return { game, message: '可用现金不足' }
  if (side === 'sell' && lots > held.shares / LOT_SIZE) return { game, message: '可卖手数不足' }
  const { shares, cost, proceeds } = quote(price, lots)
  if (side === 'buy') {
    return {
      game: { ...game, cash: round(game.cash - cost), trades: game.trades + 1,
        positions: { ...game.positions, [id]: { shares: held.shares + shares, basis: round(held.basis + cost) } } },
      sound: 'buy', message: `买入成交 · ${lots} 手`,
    }
  }
  const basis = round(held.basis * shares / held.shares)
  const profit = round(proceeds - basis)
  const positions = { ...game.positions }
  if (held.shares === shares) delete positions[id]
  else positions[id] = { shares: held.shares - shares, basis: round(held.basis - basis) }
  return {
    game: { ...game, positions, cash: round(game.cash + proceeds), trades: game.trades + 1,
      sales: game.sales + 1, wins: game.wins + Number(profit > 0), realized: round(game.realized + profit) },
    sound: 'sell', message: `卖出成交 · 已实现 ${profit >= 0 ? '+' : '−'}¥${Math.abs(profit).toFixed(2)}`,
  }
}

export function accrueInterest(game: Game): Game {
  const interest = round(game.debt * interestRate(game))
  const paid = Math.min(interest, game.cash)
  return { ...game, cash: round(game.cash - paid), debt: round(game.debt + interest - paid) }
}

export function settleFinancing(game: Game, type: 'borrow' | 'repay', amount: number): Outcome {
  if (!Number.isFinite(amount) || amount <= 0 || round(amount) !== amount) return { game, message: '请输入有效金额（最多两位小数）' }
  if (type === 'borrow') {
    if (amount > borrowingLimit(game)) return { game, message: '借款超过可借额度' }
    return { game: { ...game, cash: round(game.cash + amount), debt: round(game.debt + amount), usedLeverage: true }, message: '配资已到账' }
  }
  if (amount > Math.min(game.cash, game.debt)) return { game, message: '还款超过现金或负债余额' }
  return { game: { ...game, cash: round(game.cash - amount), debt: round(game.debt - amount) }, message: '配资已归还' }
}
