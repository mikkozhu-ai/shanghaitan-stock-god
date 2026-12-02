import { cards as rewards } from '../content/cards'
import { origins } from '../content/origins'
import { hasPassive, MAX_CARDS, announce, type Game } from './model'

import { swapCost } from './stats'
import { recycle } from './actions'
import { sequence } from './rng'

export type Suit = '♠' | '♥' | '♣' | '♦'
export type Card = { suit: Suit; rank: number }
export type HandRank = { tier: number; name: string; score: number[] }
const suits: Suit[] = ['♠', '♥', '♣', '♦']
const names = ['', '散牌', '对子', '顺子', '金花', '顺金', '豹子']
export function deck(): Card[] { return suits.flatMap(suit => Array.from({ length: 13 }, (_, i) => ({ suit, rank: i + 2 }))) }
const straightHigh = (ranks: number[]) => {
  const sorted = [...new Set(ranks)].sort((a, b) => a - b)
  if (sorted.length !== 3) return 0
  if (sorted[0] === 2 && sorted[1] === 3 && sorted[2] === 14) return 3
  if (sorted[0] === 12 && sorted[1] === 13 && sorted[2] === 14) return 14
  return sorted[2] - sorted[0] === 2 ? sorted[2] : 0
}
export function evaluateHand(cards: Card[]): HandRank {
  if (cards.length !== 3) throw new Error('扎金花必须恰好三张牌')
  const ranks = cards.map(card => card.rank).sort((a, b) => b - a)
  const flush = cards.every(card => card.suit === cards[0].suit)
  const sh = straightHigh(ranks)
  const counts = [...new Set(ranks)].map(rank => ({ rank, count: ranks.filter(value => value === rank).length })).sort((a, b) => b.count - a.count || b.rank - a.rank)
  const tier = counts[0].count === 3 ? 6 : flush && sh ? 5 : flush ? 4 : sh ? 3 : counts[0].count === 2 ? 2 : 1
  let score = tier === 5 || tier === 3 ? [sh] : tier === 6 || tier === 2 ? [...counts.map(item => item.rank), ...ranks] : ranks
  if (tier === 3 && sh === 3) score = [3]
  return { tier, name: names[tier], score }
}
export const compareHands = (a: Card[], b: Card[]) => {
  const x = evaluateHand(a), y = evaluateHand(b)
  if (x.tier !== y.tier) return x.tier - y.tier
  for (let i = 0; i < Math.max(x.score.length, y.score.length); i++) if ((x.score[i] ?? 0) !== (y.score[i] ?? 0)) return (x.score[i] ?? 0) - (y.score[i] ?? 0)
  return 0
}
function draw(g: Game, pile: Card[]) {
  const rng = sequence(g.rng)
  const index = Math.floor(rng.next() * pile.length)
  g.rng = rng.state
  return pile.splice(index, 1)[0]
}
export const rewardPool = (g: Game) => rewards.filter(c => !c.unlockNpcId || g.contacts[c.unlockNpcId])
export function startHand(g: Game) {
  if (g.ended || g.table || g.pendingCard || g.pendingStatement) return
  if (!g.hands || g.energy < 3) return announce(g, '开桌需要3精力与1次本月牌局')
  g.energy -= 3; g.hands--
  const lucky = g.luckyHands > 0
  const freeSwaps = g.nextFreeSwaps + (lucky ? 1 : 0) + (hasPassive(g, 'capitalTable') ? 1 : 0)
  g.nextFreeSwaps = 0
  if (lucky) g.luckyHands--
  for (; ;) {
    const remaining = deck(), hand = Array.from({ length: 3 }, () => draw(g, remaining)), tier = evaluateHand(hand).tier
    if (lucky && tier < 2) continue
    if (hasPassive(g, 'capitalTable') && tier < 5) {
      const rng = sequence(g.rng), reject = rng.next() >= .8
      g.rng = rng.state
      if (reject) continue
    }
    g.table = { hand, remaining, swaps: origins[g.person.origin].swaps + freeSwaps + g.swapFuel, freeSwaps, lucky, offers: [] }
    return
  }
}
export function swap(g: Game, index: number) {
  const t = g.table
  if (g.ended || !t || t.offers.length || !t.swaps || !Number.isInteger(index) || index < 0 || index > 2) return
  const options = t.remaining.filter(c => !t.lucky || evaluateHand(t.hand.map((old, i) => i === index ? c : old)).tier >= 2)
  if (!options.length) return announce(g, '本手没有可换牌')
  const fee = t.freeSwaps || g.swapFuel ? 0 : swapCost(g)
  if (g.cash < fee) return announce(g, '换牌筹码不足')
  if (t.freeSwaps) t.freeSwaps--
  else if (g.swapFuel) g.swapFuel--
  g.cash -= fee; g.ledger.poker += fee
  const card = draw(g, options)
  t.hand[index] = card; t.remaining.splice(t.remaining.indexOf(card), 1); t.swaps--
}
export function reveal(g: Game) {
  const t = g.table
  if (g.ended || !t || t.offers.length) return
  const tier = evaluateHand(t.hand).tier
  const options = rewardPool(g).filter(c => c.tier === tier).map(c => c.id)
  const rng = sequence(g.rng)
  t.offers = Array.from({ length: 3 }, () => options.splice(Math.floor(rng.next() * options.length), 1)[0])
  g.rng = rng.state
}
export function collect(g: Game, index: number) {
  const card = g.table?.offers[index]
  if (g.ended || !card) return
  g.table = null
  if (!g.collection.includes(card)) g.collection.push(card)
  if (g.inventory.length === MAX_CARDS) { g.pendingCard = card; return announce(g, '请选择旧卡替换，或回收新卡') }
  g.inventory.push(card)
  announce(g, rewards.find(c => c.id === card)!.name + ' 已收入物品栏')
}
export function replaceCard(g: Game, slot: number | null) {
  const card = g.pendingCard
  if (!card) return
  if (slot === null) recycle(g, card)
  else {
    const old = g.inventory[slot]
    if (!old) return
    recycle(g, old)
    g.inventory[slot] = card
  }
  g.pendingCard = null
}
export { MAX_CARDS } from './model'
