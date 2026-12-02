import { assets } from '../content/assets'
import { cards, type ItemId } from '../content/cards'
import type { OriginId, Avatar } from '../content/origins'
import type { Trait } from '../content/events'
import type { Card } from './poker'
import type { Period } from './macro'

export const assetById = Object.fromEntries(assets.map(a => [a.id, a]))
export const itemById = Object.fromEntries(cards.map(c => [c.id, c])) as Record<ItemId, typeof cards[number]>
export const MAX_ENERGY = 12
export const MAX_ITEMS = 8
export const TICKS = 4
export interface Profile { name: string; age: number; origin: OriginId; avatar: Avatar }
export interface Quote {
  price: number; open: number; history: number[]; steps: number[]
  defaultLoss: number; insight: string
}
export type Side = 'long' | 'short'
export type Leverage = 1 | 2 | 3
// 保证金和融资本金分开记账，同向加仓保留每笔实际免息额度。
export interface Position { side: Side; qty: number; entry: number; margin: number; interestBase: number }
export interface Property { basis: number; loan: number; principal: number }
export interface Bill {
  month: number; salary: number; extra: number; coupon: number; rent: number
  living: number; housing: number; mortgage: number; principal: number; interest: number; net: number
}
export interface Table { hand: Card[]; remaining: Card[]; swaps: number; offers: ItemId[] }
export interface News { week: number; text: string }
export interface Game {
  seed: number; rng: number; marketRng: number; person: Profile; cash: number; startingWorth: number
  week: number; tick: number; ended: boolean; script: Period[]; quotes: Record<string, Quote>
  positions: Record<string, Position>; homes: Record<string, Property>
  energy: number; hands: number; rested: boolean; traits: Trait[]
  inventory: ItemId[]; table: Table | null; perks: Partial<Record<ItemId, string>>
  bills: Bill[]; news: News[]; notice: string; noticeId: number
}
export function announce(g: Game, message: string) {
  g.notice = message
  g.noticeId++
}
export function report(g: Game, message: string) {
  announce(g, message)
  g.news.push({ week: g.week, text: message })
}
