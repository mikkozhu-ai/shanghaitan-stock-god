import { assets, type Category } from '../content/assets'
import { origins } from '../content/origins'
import { archiveStatement } from './billing'
import { generateMacro } from './macro'
import { zeroStats, maxEnergy } from './stats'
import { newLedger } from './billing'
import { readMail, replyMail, sendMail } from './mail'
import { interactNpc, strollPlace, visitCompany } from './social'
import type { PlaceId } from '../content/places'
import { npcById } from '../content/roster'
import { type Game, type Profile, type Side, type Leverage } from './model'
import { buyHome, sellHome, trade, netWorth, closePosition, type Size } from './trading'
import { confirmStatement, nextDay, nextMonth, openNextDay, prepareWeek, tickMarket } from './market'
import { startHand, replaceCard, collect, reveal, swap } from './poker'
import { discardCard, rest, encounter, useItem, research } from './actions'

export function createGame(profile: Profile, seed: number): Game {
  const origin = origins[profile.origin]
  const quotes = Object.fromEntries(assets.map(a => {
    return [a.id, { price: a.price, open: a.price, weekOpen: a.price, history: [a.price], steps: [], defaultLoss: 0, creditSpread: 0, insight: '' }]
  }))
  const g: Game = {
    seed: seed >>> 0, rng: seed >>> 0, person: { ...profile },
    cash: origin.cash, startingWorth: 0, week: 0, tick: 0, closed: false, ended: false,
    script: generateMacro(seed), quotes, positions: {}, homes: {}, energy: 0, hands: 3,
    stats: { ...origin.stats }, xp: zeroStats(), equipment: [], contacts: Object.fromEntries(origin.contacts.map(id => [id, 1])),
    reputation: origin.stats.background, inbox: [], effects: [], insights: {}, lastClue: null, creditRescued: false,
    milestones: { fiPeak: 0, commodityTrades: 0, foreignProfit: 0, techProfit: 0 }, pendingCard: null, pendingStatement: null,
    luckyHands: 0, nextFreeSwaps: 0, swapFuel: 0, collection: [],
    ledger: newLedger(origin.stats, 0),
    rested: false, traits: [], inventory: [], table: null, perks: {}, bills: [], news: [], notice: '', noticeId: 0
  }
  if (origin.home) g.homes[origin.home] = { basis: quotes[origin.home].price, loan: 0, principal: 0 }
  g.startingWorth = netWorth(g)
  g.energy = maxEnergy(g)
  g.ledger.openingWorth = g.startingWorth
  for (const id of origin.contacts) sendMail(g, {
    category: 'npc', npcId: id, title: npcById[id].name + ' · 老朋友来信', body: npcById[id].mailTopic,
    assetId: npcById[id].companyAssetId, choices: [{ id: 'study', label: '请教近况', effect: 'training', value: 10 }]
  })
  prepareWeek(g)
  return g
}
export const rankings = [
  [30, '陆家嘴股神'], [12, '外滩大鳄'], [5, '浦江新贵'], [2, '稳健理财家'], [0, '沪上小散'], [-Infinity, '外滩吹风人'],
] as const
export const titleFor = (g: Game) => rankings.find(([multiple]) => netWorth(g) >= g.startingWorth * multiple)![1]

export type Command =
  | { type: 'CONFIRM_STATEMENT' }
  | { type: 'STROLL_PLACE'; placeId: PlaceId; activityId: string }
  | { type: 'INTERACT_NPC'; npcId: string; topicIndex: number }
  | { type: 'VISIT_COMPANY'; assetId: string; topicIndex?: number }
  | { type: 'READ_MAIL'; mailId: string }
  | { type: 'REPLY_MAIL'; mailId: string; choiceId: string }
  | { type: 'DISCARD_CARD'; slot: number }
  | { type: 'REPLACE_CARD'; slot: number | null }
  | { type: 'tick' | 'openDay' | 'nextDay' | 'retire' | 'month' | 'rest' | 'event' | 'deal' | 'reveal' }
  | { type: 'research'; category: Category }
  | { type: 'swap' | 'collect'; index: number }
  | { type: 'item'; id: string; slot: number }
  | { type: 'trade'; id: string; side: Side; lev: Leverage; size: Size }
  | { type: 'close' | 'mortgage' | 'buyHome' | 'sellHome'; id: string }
export function reduceGame(current: Game, cmd: Command): Game {
  if (cmd.type === 'retire' && !current.ended) {
    const g = { ...current, bills: [...current.bills], inbox: [...current.inbox], perks: { ...current.perks }, pendingCard: null, table: null }
    if (g.pendingStatement) archiveStatement(g)
    else g.cash -= g.ledger.interest
    g.ended = true
    return g
  }
  if (current.pendingStatement && cmd.type !== 'CONFIRM_STATEMENT') return current
  if (current.pendingCard && cmd.type !== 'REPLACE_CARD') return current
  if (current.ended || (current.table && !['swap', 'collect', 'reveal'].includes(cmd.type))) return current
  // 市场与账户独立复制，历史账单和消息均只追加，避免逐次深拷贝十七年的归档。
  const g: Game = {
    ...current, person: { ...current.person }, quotes: Object.fromEntries(
      Object.entries(current.quotes).map(([id, q]) => [id, { ...q, history: [...q.history] }])),
    stats: { ...current.stats }, xp: { ...current.xp }, equipment: [...current.equipment], contacts: { ...current.contacts },
    ledger: { ...current.ledger }, effects: [...current.effects], insights: { ...current.insights }, inbox: [...current.inbox],
    collection: [...current.collection], milestones: { ...current.milestones },
    positions: Object.fromEntries(Object.entries(current.positions).map(([id, p]) => [id, { ...p }])), homes: Object.fromEntries(Object.entries(current.homes).map(([id, h]) => [id, { ...h }])),
    traits: [...current.traits], perks: { ...current.perks }, inventory: [...current.inventory], bills: [...current.bills],
    news: [...current.news], table: current.table && { ...current.table, hand: [...current.table.hand], remaining: [...current.table.remaining] }
  }
  switch (cmd.type) {
    case 'CONFIRM_STATEMENT': confirmStatement(g); break
    case 'STROLL_PLACE': strollPlace(g, cmd.placeId, cmd.activityId); break
    case 'INTERACT_NPC': interactNpc(g, cmd.npcId, cmd.topicIndex); break
    case 'VISIT_COMPANY': visitCompany(g, cmd.assetId, cmd.topicIndex); break
    case 'READ_MAIL': readMail(g, cmd.mailId); break
    case 'REPLY_MAIL': replyMail(g, cmd.mailId, cmd.choiceId); break
    case 'DISCARD_CARD': discardCard(g, cmd.slot); break
    case 'REPLACE_CARD': replaceCard(g, cmd.slot); break
    case 'tick': tickMarket(g); break
    case 'openDay': openNextDay(g); break
    case 'nextDay': nextDay(g); break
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
