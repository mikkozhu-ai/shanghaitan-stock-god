import { stocks } from '../data/stocks'
import type { Catalyst, Flow, Game, Stock } from '../types/game'
import { sequence } from './rng'

export const MIN_PRICE = 1.5
export const round = (amount: number) => Math.round(amount * 100) / 100
export const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))
export const phase = (day: number) => day <= 10 ? '初入西康路' : day <= 20 ? '黄河路风云' : '决战浦江巅'
const flows: Flow[] = ['吸筹', '拉升', '派发']

function stockMap(make: (stock: typeof stocks[number]) => Stock): Game['stocks'] {
  return Object.fromEntries(stocks.map(stock => [stock.id, make(stock)])) as Game['stocks']
}

export function initialMarket() {
  return stockMap((stock) => ({
    price: stock.initial, change: round((stock.initial / stock.history[8] - 1) * 100) / 100,
    history: [...stock.history], flow: '吸筹',
  }))
}

export function prepareMarket(day: number, seed: number) {
  const rng = sequence(seed)
  const draw = rng.next()
  const magnitude = .015 + rng.next() * .02
  const mood = day === 1 ? .017 : draw < (day > 20 ? .52 : .43) ? magnitude
    : draw > (day > 20 ? .71 : .76) ? -magnitude : (rng.next() - .5) * .01
  const order = [...stocks]
  const pendingCatalysts: Catalyst[] = []
  if (day === 1) {
    pendingCatalysts.push({ stock: '600603', pct: .105 })
    order.splice(2, 1)
  }
  while (pendingCatalysts.length < 3) {
    const [stock] = order.splice(Math.floor(rng.next() * order.length), 1)
    const pct = rng.next() < (mood < -.01 ? .46 : .67)
      ? .04 + rng.next() * .07 : -(.04 + rng.next() * .06)
    pendingCatalysts.push({ stock: stock.id, pct })
  }
  return { mood, pendingCatalysts, exceptional: day > 10 && rng.next() < .25, rng: rng.state }
}

export function safePrice(price: number, change: number, exceptional = false) {
  const maxPrice = Math.floor(Number.MAX_SAFE_INTEGER / 122)
  const previous = Number.isFinite(price) ? clamp(price, MIN_PRICE, maxPrice) : MIN_PRICE
  const low = exceptional ? -.15 : -.12
  const high = exceptional ? .22 : .16
  const move = Number.isNaN(change) ? 0 : clamp(change, low, high)
  // Round inward at the limits so cent rounding cannot breach a daily band.
  const lowerPrice = Math.ceil((previous * (1 + low) - 1e-9) * 100) / 100
  const upperPrice = Math.floor((previous * (1 + high) + 1e-9) * 100) / 100
  return Math.max(MIN_PRICE, clamp(round(previous * (1 + move)), lowerPrice, upperPrice))
}

export function evolveMarket(game: Game) {
  const rng = sequence(game.rng)
  const scale = game.day <= 10 ? .65 : game.day <= 20 ? .94 : 1.2
  const market = stockMap(definition => {
    const stock = game.stocks[definition.id]
    const catalyst = game.pendingCatalysts.filter(item => item.stock === definition.id)
      .reduce((total, item) => total + item.pct, 0)
    const flow = { 吸筹: .009, 拉升: .038, 派发: -.03 }[stock.flow] * scale
    const reversion = clamp((definition.initial / stock.price - 1) * .028, -.023, .023)
    const noise = (rng.next() * 2 - 1) * definition.volatility * scale
    const price = safePrice(stock.price, game.mood * definition.bias + catalyst + flow + reversion + noise, game.exceptional)
    const nextFlow = rng.next() < .45 ? stock.flow : flows[(flows.indexOf(stock.flow) + 1) % flows.length]
    return { price, change: price / stock.price - 1, history: [...stock.history.slice(-14), price], flow: nextFlow }
  })
  return { stocks: market, rng: rng.state }
}
