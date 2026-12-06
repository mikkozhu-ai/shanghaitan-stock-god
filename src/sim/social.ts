import { refreshDerivedStats } from './derivedStats'
import { fieldDirections } from '../content/fieldNotes'
import { outingRules } from '../content/outing'
import { beatOf, npcsCoveringAsset, topicMeta } from '../content/beats'
import { socialRules } from '../content/social'
import { equipmentById, legacyVenueAlias, venueById, type PlaceId, type Venue, type Equipment } from '../content/places'
import { npcById } from '../content/roster'
import { changeFavor, recordRelationship, spendFavor } from './relationships'
import { trainAtVenue } from './venueTraining'
import { checkAchievements } from './bonds'
import { emitStreetRumor } from './cityEvents'
import { generateNpcSignal, playerBeatHoldings } from './intel/rumor'
import { tierArrows } from './intel/truth'
import { passiveAmount, assetById, announce, maxCards, report, type Game } from './model'
import { range, sequence } from './rng'
import { maxEnergy, purchasePrice } from './stats'
import { currentEntry, calendarFor } from './cityCalendar'
import { atStop, doorReason, outingSlot, tradingReason } from './outingClock'
import { whoIsAt } from './introductions'
import { finishOuting } from './outingReceipt'

export const topics = ['聊聊基本面', '打听风声', '帮我看看仓位'] as const
export function venueAvailability(g: Game, v: Venue) {
  const price = purchasePrice(g,v.price)
  let reason = doorReason(g,v)
  if (!reason && v.id === 'halfMarathon') {
    const race = calendarFor(g.seed,g.week).find(e => e.kind === 'marathon' && atStop(g,e))
    if (!race || g.outing.attended[g.tick]) reason = '仅限日历中的半马活动'
  }
  if (!reason && v.require?.ability && g.stats.ability < v.require.ability) reason = '能力 ≥ ' + v.require.ability
  if (!reason && v.require?.vitality && g.stats.vitality < v.require.vitality) reason = '体力 ≥ ' + v.require.vitality
  if (!reason && v.limit === 'month' && g.venueLog.monthly[v.id] === Math.floor(g.week/4)) reason = '本月已去过'
  if (!reason && v.limit === 'week' && g.outing.weekly[v.id] === g.week) reason = '本周已去过'
  if (!reason && g.energy < v.energy) reason = '精力不足'
  if (!reason && price > 0 && g.cash < price) reason = '现金不足'
  return { available: !reason, reason, price }
}
export function gearPrice(g: Game, item: Equipment) {
  return Math.round(purchasePrice(g,item.price) * (g.cityBuffs.gearDiscount ?? 1) *
    (currentEntry(g,item.shopId,'sale') ? outingRules.sale : 1))
}
export function strollPlace(g: Game, _placeId: PlaceId, activityId: string) {
  if (!outingSlot(g)) return announce(g,tradingReason)
  const gear = equipmentById[activityId]
  const v = venueById[gear?.shopId ?? activityId] ?? venueById[legacyVenueAlias[activityId]]
  if (!v) return announce(g,'活动不可用')
  if (gear) {
    const reason = doorReason(g,v)
    if (reason) return announce(g,reason)
    if (g.equipment.includes(gear.id)) return announce(g,'该装备已持有')
    const cost = gearPrice(g,gear)
    if (g.energy < 1 || g.cash < cost) return announce(g,'精力或现金不足')
    g.energy--; g.cash -= cost; g.ledger.equipment += cost
    delete g.cityBuffs.gearDiscount
    g.equipment.push(gear.id)
    refreshDerivedStats(g)
    finishOuting(g,v.districtId,v.id,{title:v.name, energy:-1, cash:-cost, notes:['购入' + gear.name]})
    return
  }
  const { reason, price } = venueAvailability(g,v)
  if (reason) return announce(g,reason)
  if (v.kind === 'shop' || v.kind === 'game') return announce(g,'请选择商品或对局')
  if (v.id === 'halfMarathon') g.outing.attended[g.tick] = calendarFor(g.seed,g.week).find(e => e.kind === 'marathon')!.id
  g.cash -= price; g.ledger.services += price; g.energy -= v.energy
  if (v.limit === 'week') g.outing.weekly[v.id] = g.week
  if (v.limit === 'month') g.venueLog.monthly[v.id] = Math.floor(g.week/4)
  if (v.id === 'halfMarathon' && !g.visitedVenues?.includes(v.id)) (g.visitedVenues ??= []).push(v.id)
  const experience = trainAtVenue(g,v)
  const notes: string[] = []
  let people: string | undefined
  const recovery = Math.min(v.recover,maxEnergy(g)-g.energy)
  g.energy += recovery
  const familiar = (v.kind === 'social' || v.exercise) && whoIsAt(g,v.id).find(n => g.contacts[n.id])
  if (familiar) {
    const before = g.favor[familiar.id]
    changeFavor(g,familiar.id,1 + Number(v.exercise && g.outing.worn.carry === 'racket'))
    people = familiar.name + '人情 +' + (g.favor[familiar.id]-before)
  }
  if (v.kind === 'social' && range(g,0,1) < outingRules.rumorChance) {
    const pool = fieldDirections.filter(d => d.district === v.districtId).flatMap(d => d.assets)
    notes.push('风声 · ' + emitStreetRumor(g,v.name,pool[Math.floor(range(g,0,pool.length))],'normal',v.id))
  }
  if (v.special === 'freeSwap') { g.incensePity = true; notes.push('下次商K/牌局保底对子') }
  if (v.special === 'artDiscountRoll' && range(g,0,1) < .1) {
    if (g.inventory.length < maxCards(g)) g.inventory.push('discount')
    else g.pendingCard = 'discount'
    if (!g.collection.includes('discount')) g.collection.push('discount')
    notes.push('获得八五折扫货')
  }
  finishOuting(g,v.districtId,v.id,{title:v.name, energy:recovery-v.energy, cash:-price, experience, people, notes})
}

export function interactNpc(g: Game, npcId: string, topicIndex: number, assetId?: string) {
  const n = npcById[npcId]
  const meta = topicMeta[topicIndex]
  if (!n || !g.contacts[npcId] || !Number.isInteger(topicIndex) || !meta) {
    return announce(g, '请先结识人物并选择话题')
  }
  const intimacy = g.contacts[npcId]
  if (intimacy < meta.unlockLevel) {
    return announce(g, `需亲密度达到 Lv.${meta.unlockLevel} 才能${meta.label}`)
  }
  const beat = beatOf(npcId)
  if (!beat.length) return announce(g, '暂无圈子标的')
  if (meta.id === 'risk') {
    const held = playerBeatHoldings(g, npcId)
    if (!held.length) return announce(g, `先在${n.name}圈子里建仓`)
    if (assetId && !held.includes(assetId)) return announce(g, '请选择该人物圈子内的持仓标的')
  } else if (meta.id === 'fundamental' && assetId && !beat.includes(assetId)) {
    return announce(g, '该标的不在人物圈子内')
  }
  if (g.energy < 1) return announce(g, '约见需要1点精力')

  const rng = sequence(g.rng)
  if (!spendFavor(g, npcId, socialRules.intelCost)) return announce(g, '人情不足，可请客或办委托')
  const free = ['外滩', '陆家嘴'].includes(n.district) && rng.next() < passiveAmount(g, 'freeRide')
  if (!free) g.energy--
  g.rng = rng.state
  const { signal } = generateNpcSignal(g, npcId, meta.id, assetId)
  recordRelationship(g, npcId, 'visit')
  checkAchievements(g)

  g.lastMeeting = {
    id: g.noticeId + 1,
    npcId,
    signalId: signal.id,
    topic: meta.id,
    intimacyGain: g.contacts[npcId] - intimacy,
    energySpent: free ? 0 : 1,
  }

  const targetName = assetById[signal.assetId]?.name ?? signal.assetId
  const tag = signal.calm ? '风平浪静' : `${targetName} ${tierArrows(signal.direction, signal.strength)}`
  report(g, `${n.name} · ${meta.label} · ${tag}`)
}

export function visitCompany(g: Game, assetId: string, topicIndex = 0) {
  const candidates = [
    ...(assetById[assetId]?.contactIds ?? []),
    ...npcsCoveringAsset(assetId),
  ]
  const contact = candidates.find(id => g.contacts[id] && beatOf(id).includes(assetId))
  if (!contact) return announce(g, '请先结识该标的圈子内的联络人')
  interactNpc(g, contact, topicIndex, assetId)
}
