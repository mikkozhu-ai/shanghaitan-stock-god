import { finishOuting } from './outingReceipt'
import { districtByName } from '../content/places'
import { outingSlot, tradingReason } from './outingClock'
import { range } from './rng'
import { outingRules } from '../content/outing'
import { crewEffects, refreshCrewEffects } from './crewEffects'
import { circles, growth } from '../content/growth'
import { npcById } from '../content/roster'
import { socialRules as rules } from '../content/social'
import { checkBondStories } from './bonds'
import { refreshDerivedStats } from './derivedStats'
import { announce, maxCards, report, type Game, type Relationship } from './model'
import { hasStatUnlock } from './statUnlocks'
import { purchasePrice } from './stats'

export const favorCap = (g: Game) => growth.favor.cap + Number(hasStatUnlock(g, 'charm', 50)) * rules.capBonus
export const startingFavor = (g: Game) => growth.favor.initial + Number(hasStatUnlock(g, 'charm', 25)) * rules.initialBonus
export const relationship = (g: Game, id: string): Relationship =>
  g.relations[id] ??= { visits: 0, recoveryWeek: g.week }
export function changeFavor(g: Game, id: string, delta: number) {
  if (!g.contacts[id]) return
  const old = g.favor[id] ?? 0
  g.favor[id] = Math.max(0, Math.min(favorCap(g), old + delta))
  if (g.favor[id] !== old) announce(g, npcById[id].name + ' · 人情 ' + g.favor[id] + '/' + favorCap(g))
}
export function spendFavor(g: Game, id: string, cost: number) {
  if (!g.contacts[id] || (g.favor[id] ?? 0) < cost) return false
  changeFavor(g, id, -cost)
  return true
}
export const spendIntroductionFavor = (g: Game, id: string) => spendFavor(g, id, rules.introductionCost)

export function recordRelationship(g: Game, id: string, event: 'visit' | 'commission' | 'helped' | { signal: string }) {
  if (!g.contacts[id]) return
  const r = relationship(g, id)
  if (event === 'visit') r.visits++
  else if (typeof event === 'object') {
    if (g.contacts[id] !== 3) return
    const signals = r.profitSignals ??= []
    if (signals.length >= rules.profitSignals || signals.includes(event.signal)) return
    signals.push(event.signal)
  } else r[event] = true
  const before = crewEffects(g)
  const conditions = [true, r.visits >= rules.visits, r.commission, (r.profitSignals?.length ?? 0) >= rules.profitSignals, r.helped]
  while (conditions[g.contacts[id]]) {
    const lv = ++g.contacts[id]
    if (lv === 4) r.friendWeek = g.week
    checkBondStories(g, id)
    report(g, npcById[id].name + ' · ' + rules.levels[lv - 1])
  }
  refreshCrewEffects(g,before)
  refreshDerivedStats(g)
}
export function profitHint(g: Game, id: string) {
  const done = g.contacts[id] >= 4 ? rules.profitSignals : g.relations[id]?.profitSignals?.length ?? 0
  return `按他的消息赚到钱 ${done}/${rules.profitSignals}`
}
export function intimacyHint(g: Game, id: string) {
  const remaining = Math.max(0, rules.visits - (g.relations[id]?.visits ?? 0))
  return ['再往来 ' + remaining + ' 次', '办成他的一件委托', profitHint(g,id), '等他开口', '已是生死之交'][g.contacts[id] - 1]
}
export function crewCost(g: Game, ids: string[]) {
  const month = Math.floor(g.week / 4), seats = circles[g.circle].seats
  const added = ids.filter(id => !g.crew.includes(id))
  const charged = g.crewEditMonth === month ? added.slice(Math.max(0, seats - g.crew.length)) : []
  const energy = charged.length * rules.changeEnergy
  const reason = ids.length > seats || new Set(ids).size !== ids.length || ids.some(id => !Object.hasOwn(g.contacts,id)) ? '席位不足、重复或尚未结识'
    : charged.some(id => !g.favor[id]) ? '换入人物需要 1 点人情' : energy > g.energy ? '调整班底精力不足' : ''
  return { charged, energy, reason, month }
}
export function setCrew(g: Game, ids: string[]) {
  const { charged, energy, reason, month } = crewCost(g, ids)
  if (reason) { announce(g, reason); return false }
  const removed = g.crew.some(id => !ids.includes(id))
  if (!removed && ids.every(id => g.crew.includes(id))) return true
  if (removed) g.crewEditMonth = month
  g.energy -= energy
  for (const id of charged) spendFavor(g, id, 1)
  const before = crewEffects(g)
  g.crew = [...ids]
  refreshCrewEffects(g,before)
  refreshDerivedStats(g)
  report(g, '班底已调整' + (energy ? ' · 精力 −' + energy + ' · 换入者各用 1 人情' : ' · 免费'))
  return true
}
export function recoverFavor(g: Game) {
  for (const id of Object.keys(g.contacts)) {
    const r = relationship(g, id)
    const weeks = g.crew.includes(id) ? rules.crewWeeks : Object.keys(g.contacts).length >= rules.contactsForRecovery ? rules.collectionWeeks : rules.otherWeeks
    if (g.week - r.recoveryWeek < weeks) continue
    changeFavor(g, id, 1)
    r.recoveryWeek = g.week
  }
}
export const mealPrice = (g: Game, id: string) => purchasePrice(g, rules.meal[npcById[id].tier])
export function mealReason(g: Game, id: string) {
  if (!outingSlot(g)) return tradingReason
  if (!g.contacts[id]) return '尚未结识'
  if (g.relations[id]?.mealWeek === g.week) return '本周已请客'
  if (g.energy < 1 || g.cash < mealPrice(g, id)) return '精力或现金不足'
  return ''
}
export function treatMeal(g: Game, id: string) {
  const reason = mealReason(g, id)
  if (reason) { announce(g, reason); return false }
  const cost = mealPrice(g, id)
  g.energy--; g.cash -= cost; g.ledger.services += cost
  relationship(g, id).mealWeek = g.week
  const before = g.favor[id]
  changeFavor(g, id, rules.mealGain + Number(g.outing.worn.accessory === 'brooch' && range(g,0,1) < outingRules.brooch))
  recordRelationship(g, id, 'visit')
  finishOuting(g, districtByName[npcById[id].district].id, 'meal-' + id, {title:'请' + npcById[id].name + '吃饭', energy:-1, cash:-cost, people:'人情 +' + (g.favor[id]-before)})
  return true
}
export function cardReason(g: Game, id: string) {
  if (!npcById[id]?.unlockedCardId || !(g.contacts[id] >= 3)) return '需亲密 Lv.3'
  if ((g.relations[id]?.cardWeek ?? -Infinity) + rules.cardWeeks > g.week) return '距上次出手不足 12 周'
  if (g.pendingCard) return '先处理待替换手牌'
  return (g.favor[id] ?? 0) < rules.cardCost ? '需要 3 点人情' : ''
}
export function requestCard(g: Game, id: string) {
  const reason = cardReason(g, id)
  if (reason) { announce(g, reason); return false }
  const card = npcById[id].unlockedCardId!
  spendFavor(g, id, rules.cardCost)
  relationship(g, id).cardWeek = g.week
  if (!g.collection.includes(card)) g.collection.push(card)
  if (g.inventory.length >= maxCards(g)) g.pendingCard = card
  else g.inventory.push(card)
  report(g, npcById[id].name + '出手 · 获得专属卡')
  return true
}
export function recordTable(g: Game, seats: string[], winners: string[]) {
  for (const id of seats.filter(id => g.contacts[id])) {
    recordRelationship(g, id, 'visit')
    const r = relationship(g, id)
    if (winners.includes(id) && r.tableWeek !== g.week) {
      changeFavor(g, id, 1)
      r.tableWeek = g.week
    }
  }
}
