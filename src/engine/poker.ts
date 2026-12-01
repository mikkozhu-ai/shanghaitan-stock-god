import { sequence } from './rng'
import type { OriginId, PokerActionCard } from '../types/game'
import { assets } from '../data/assets'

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
export function deal(seed: number): Card[] {
  const rng = sequence(seed), cards = deck()
  for (let i = cards.length - 1; i > 0; i--) { const j = Math.floor(rng.next() * (i + 1)); [cards[i], cards[j]] = [cards[j], cards[i]] }
  return cards.slice(0, 3)
}
export function replaceCard(cards: Card[], index: number, seed: number): Card[] {
  if (index < 0 || index > 2 || cards.length !== 3) throw new Error('换牌位置无效')
  const used = new Set(cards.map(c => `${c.suit}${c.rank}`)), remaining = deck().filter(c => !used.has(`${c.suit}${c.rank}`))
  const replacement = remaining[Math.floor(sequence(seed).next() * remaining.length)]
  return cards.map((card, i) => i === index ? replacement : card)
}
export function drawActionCards(tier: number, origin: OriginId, seed: number): PokerActionCard[] {
  const level = Math.max(1, Math.min(6, Math.floor(tier)))
  const candidates = assets.filter(asset => {
    if (origin === 'heir') return asset.category === 'bonds' || asset.category === 'collectibles'
    if (origin === 'coder') return ['科技', '算力', '币'].some(word => `${asset.name}${asset.profile}`.includes(word)) || asset.id === 'crypto'
    if (origin === 'broker') return asset.region === 'cn_stock' || asset.region === 'global_stock'
    return asset.category === 'commodities' || asset.category === 'collectibles' || asset.category === 'stocks'
  })
  const shuffled = [...candidates].sort((a, b) => a.id.localeCompare(b.id))
  const rng = sequence(seed ^ (level * 0x9e3779b9))
  for (let i = shuffled.length - 1; i > 0; i--) { const j = Math.floor(rng.next() * (i + 1)); [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]] }
  const target = shuffled[0] ?? assets[0]
  const second = shuffled.find(asset => asset.id !== target.id) ?? target
  const cashAmount = [5000, 12000, 20000, 35000, 60000, 100000][level - 1]
  const catalystPct = [.04, .06, .08, .11, .15, .2][level - 1]
  const bonus = (id: string, title: string, tag: string, desc: string, kind: PokerActionCard['kind'], extra: Partial<PokerActionCard> = {}): PokerActionCard => ({ id, title, tag, desc, kind, ...extra })
  const sets: PokerActionCard[][] = [
    [bonus('cash-small', '账外收入', '稳健', `现金入账 ¥${cashAmount.toLocaleString()}。`, 'cash', { amount: cashAmount }), bonus('asset-tip', `${target.name}风声`, '独家', `获得${target.name}真实催化 +${Math.round(catalystPct * 100)}%，并记入情报。`, 'catalyst', { assetId: target.id, amount: catalystPct }), bonus('macro-glimpse', '周期简报', '宏观', '揭晓下一架空周期及其主线。', 'macro')],
    [bonus('cash-mid', '特别奖金', '进阶', `现金入账 ¥${cashAmount.toLocaleString()}。`, 'cash', { amount: cashAmount }), bonus('asset-tip-2', `${second.name}研报`, '研报', `注入${second.name} +${Math.round(catalystPct * 100)}%真实催化，并添加看多情报徽章。`, 'catalyst', { assetId: second.id, amount: catalystPct }), bonus('trade-half', '交易佣金折扣', '优惠', '后续交易佣金降低 50%。', 'tradingDiscount', { amount: .5 })],
    [bonus('cash-large', '贵宾分红', '稀有', `现金入账 ¥${cashAmount.toLocaleString()}。`, 'cash', { amount: cashAmount }), bonus('macro-glimpse-2', '周期预警', '天眼', '揭晓下一架空周期及其主线。', 'macro'), bonus('finance-discount', '融资月息券', '低息', '融资月息减少 0.5 个百分点，持续至本局结束。', 'financingDiscount', { amount: .005 })],
  ]
  const chosen = sets[level === 1 ? 0 : level <= 3 ? 1 : 2]
  return chosen.map((card, i) => ({ ...card, id: `${level}-${seed >>> 0}-${i}` }))
}
