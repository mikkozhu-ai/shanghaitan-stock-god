import { passiveOwner, type PassiveEffect } from '../content/roster'
import type { WorldEvent } from './worldEvents'
import type { FiveStats } from '../content/places'
import { assets } from '../content/assets'
import { cards, type ItemId } from '../content/cards'
import type { OriginId, Avatar } from '../content/origins'
import type { Trait } from '../content/events'
import type { Card } from './poker'
import type { Period } from './macro'

export const assetById = Object.fromEntries(assets.map(a => [a.id, a]))
export const itemById = Object.fromEntries(cards.map(c => [c.id, c])) as Record<ItemId, typeof cards[number]>
export const MAX_CARDS = 3
export const MAX_ITEMS = MAX_CARDS
export { TICKS, DAYS_PER_WEEK, BARS_PER_DAY } from './calendar'
import { TICKS } from './calendar'
export interface Financing { amount: number; until: number; relaxedMargin: number }
export interface Protection { price: number; qty: number; rate: number; until: number }
export interface Ledger { trading: number; incidental: number; services: number; equipment: number; fees: number; poker: number; interest: number; openingWorth: number; openingStats: FiveStats }
export interface MonthlyStatement extends Bill {
  income: { salary: number; coupon: number; rent: number; trading: number; incidental: number }
  expenses: { living: number; housing: number; mortgage: number; interest: number; services: number; equipment: number; fees: number; poker: number }
  netCashFlow: number; netWorthChange: number; statGrowth: FiveStats
}
export interface Clue { assetId: string; week: number; untilWeek: number; keyword: string; returns: number[]; defaults: number[] }
export interface MailChoice { id: string; label: string; effect: 'cash' | 'reputation' | 'training' | 'clue' | 'introduce'; value: number; npcId?: string }
export interface MailItem { event?: WorldEvent; id: string; week: number; category: 'market' | 'npc' | 'bill'; title: string; body: string; read: boolean; assetId?: string; npcId?: string; choices?: MailChoice[]; reply?: string; clue?: Clue; statement?: MonthlyStatement }
export interface MarketEffect { id: string; assetId: string; until: number; rate: number; start: number }
export interface Profile { name: string; age: number; origin: OriginId; avatar: Avatar }
export interface Quote {
  price: number; open: number; weekOpen: number; history: number[]; steps: number[]
  defaultLoss: number; creditSpread: number; insight: string
}
export type Side = 'long' | 'short'
export type Leverage = 1 | 2 | 3
// 保证金和融资本金分开记账，同向加仓保留每笔实际免息额度。
export interface Position { financing: Financing[]; protection?: Protection; openingFees: number; side: Side; qty: number; entry: number; margin: number; interestBase: number }
export interface Property { basis: number; loan: number; principal: number; freeUntil?: number; protection?: Protection }
export interface Bill {
  month: number; salary: number; extra: number; coupon: number; rent: number
  living: number; housing: number; mortgage: number; principal: number; interest: number; net: number
}
export interface Table { hand: Card[]; remaining: Card[]; swaps: number; freeSwaps: number; lucky: boolean; offers: ItemId[] }
export interface News { week: number; text: string }
export interface Game {
  stats: FiveStats; xp: FiveStats; equipment: string[]; contacts: Record<string, number>; reputation: number
  inbox: MailItem[]; lastClue: Clue | null; effects: MarketEffect[]; insights: Record<string, { until: number; text: string }>
  swapFuel: number; luckyHands: number; nextFreeSwaps: number; pendingCard: ItemId | null; collection: ItemId[]
  pendingStatement: MonthlyStatement | null; ledger: Ledger
  milestones: { fiPeak: number; commodityTrades: number; foreignProfit: number; techProfit: number }; creditRescued: boolean
  seed: number; rng: number; person: Profile; cash: number; startingWorth: number
  week: number; tick: number; closed: boolean; ended: boolean; script: Period[]; quotes: Record<string, Quote>
  positions: Record<string, Position>; homes: Record<string, Property>
  energy: number; hands: number; rested: boolean; traits: Trait[]
  inventory: ItemId[]; table: Table | null; perks: Partial<Record<ItemId, string>>
  bills: MonthlyStatement[]; news: News[]; notice: string; noticeId: number
}
export function hasPassive(g: Game, effect: PassiveEffect) { return !!g.contacts[passiveOwner[effect]] }
export const clock = (g: Game) => g.week * TICKS + g.tick + Number(g.closed)
export const active = (g: Game, id: string, assetId: string) => g.effects.some(e => e.id === id && (e.assetId === assetId || e.assetId === 'global') && e.until > clock(g))
export function announce(g: Game, message: string) {
  g.notice = message
  g.noticeId++
}
export function report(g: Game, message: string) {
  announce(g, message)
  g.news.push({ week: g.week, text: message })
}
