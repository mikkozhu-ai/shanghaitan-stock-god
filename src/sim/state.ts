import { assets, type Category } from '../content/assets'
import { origins } from '../content/origins'
import { generateMacro } from './macro'
import { sequence } from './rng'
import { MAX_ENERGY, type Game, type Profile, type Side, type Leverage } from './model'
import { buyHome, sellHome, trade, netWorth, closePosition, type Size } from './trading'
import { nextMonth, prepareWeek, tickMarket } from './market'
import { startHand, collect, reveal, swap } from './poker'
import { rest, encounter, useItem, research } from './actions'

export function createGame(profile: Profile, seed: number): Game {
  const origin = origins[profile.origin]
  const rng = sequence(seed ^ 0xa37c)
  const quotes = Object.fromEntries(assets.map(a => {
    let p = a.price
    const history = [p]
    for (let i = 0; i < 23; i++) { p *= 1 + (rng.next() - .5) * a.vol; history.unshift(p) }
    return [a.id, { price: a.price, open: history[history.length - 5], history, steps: [], defaultLoss: 0, insight: '' }]
  }))
  const g: Game = { seed: seed >>> 0, rng: seed >>> 0, marketRng: rng.state, person: { ...profile },
    cash: origin.cash, startingWorth: 0, week: 0, tick: 0, ended: false,
    script: generateMacro(seed), quotes, positions: {}, homes: {}, energy: MAX_ENERGY, hands: 3,
    rested: false, traits: [], inventory: [], table: null, perks: {}, bills: [], news: [], notice: '', noticeId: 0 }
  if (origin.home) g.homes[origin.home] = { basis: quotes[origin.home].price, loan: 0, principal: 0 }
  g.startingWorth = netWorth(g)
  prepareWeek(g)
  return g
}
export const rankings = [
  [30, '陆家嘴股神'], [12, '外滩大鳄'], [5, '浦江新贵'], [2, '稳健理财家'], [0, '沪上小散'], [-Infinity, '外滩吹风人'],
] as const
export const titleFor = (g: Game) => rankings.find(([multiple]) => netWorth(g) >= g.startingWorth * multiple)![1]

export type Command =
  | { type: 'tick' | 'month' | 'rest' | 'event' | 'deal' | 'reveal' }
  | { type: 'research'; category: Category }
  | { type: 'swap' | 'collect'; index: number }
  | { type: 'item'; id: string; slot: number }
  | { type: 'trade'; id: string; side: Side; lev: Leverage; size: Size }
  | { type: 'close' | 'mortgage' | 'buyHome' | 'sellHome'; id: string }
export function reduceGame(current: Game, cmd: Command): Game {
  if (current.ended || (current.table && !['swap', 'collect', 'reveal'].includes(cmd.type))) return current
  // 市场与账户独立复制，历史账单和消息均只追加，避免逐次深拷贝十七年的归档。
  const g: Game = { ...current, person: { ...current.person }, quotes: Object.fromEntries(
    Object.entries(current.quotes).map(([id, q]) => [id, { ...q }])),
    positions: { ...current.positions }, homes: Object.fromEntries(Object.entries(current.homes).map(([id,h]) => [id,{ ...h }])),
    traits: [...current.traits], perks: { ...current.perks }, inventory: [...current.inventory], bills: [...current.bills],
    news: [...current.news], table: current.table && { ...current.table, hand: [...current.table.hand], remaining: [...current.table.remaining] } }
  switch (cmd.type) {
    case 'tick': tickMarket(g); break
    case 'month': nextMonth(g); break
    case 'rest': rest(g); break
    case 'event': encounter(g); break
    case 'deal': startHand(g); break
    case 'reveal': reveal(g); break
    case 'research': research(g, cmd.category); break
    case 'swap': swap(g, cmd.index); break
    case 'collect': collect(g, cmd.index); break
    case 'item': useItem(g, cmd.slot, cmd.id); break
    case 'trade': trade(g, cmd.id, cmd.side, cmd.lev, cmd.size); break
    case 'close': closePosition(g, cmd.id); break
    case 'mortgage': case 'buyHome': buyHome(g, cmd.id, cmd.type === 'mortgage'); break
    case 'sellHome': sellHome(g, cmd.id); break
  }
  return g
}
