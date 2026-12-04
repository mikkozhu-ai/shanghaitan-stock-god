import { beatOf, npcsCoveringAsset, topicMeta } from '../content/beats'
import { intelTuning } from '../content/intelTuning'
import {
  districtById,
  equipmentById,
  legacyVenueAlias,
  normalizeDistrict,
  statKeys,
  venueById,
  type DistrictId,
  type PlaceId,
  type Venue,
} from '../content/places'
import { roster, npcById, type NpcTier } from '../content/roster'
import { hiddenDistrictVenues } from '../content/weekendSpecials'
import { TICKS } from './calendar'
import { checkAchievements, checkBondStories, progressCommissions } from './bonds'
import { dayKey, maybeTriggerCityEvent } from './cityEvents'
import { applyRumorFilter, generateNpcSignal, playerBeatHoldings, rumorHash } from './intel/rumor'
import { addSignal } from './intel/signals'
import { exactReturn, nonZeroStrength, tierArrows } from './intel/truth'
import { unlock } from './mail'
import { hasPassive, assetById, announce, clock, maxCards, report, type Game } from './model'
import { sequence } from './rng'
import { hasStatUnlock, weeklyMeetingsCap } from './statUnlocks'
import { eligible, gain, hasEquipmentSet, maxEnergy, purchasePrice, train, trainingMultiplier, venueEncounterChance } from './stats'
import { netWorth } from './trading'
import { activeWeekendSpecial, districtEventsCompleted, districtFamiliarity, weekendSightingsForWeek } from './weekend'

export const topics = ['聊聊基本面', '打听风声', '帮我看看仓位'] as const

export interface VenueStatus {
  available: boolean
  reason?: string
  price: number
  encounterPct: number
}

export function venueAvailability(g: Game, venue: Venue): VenueStatus {
  const price = purchasePrice(g, venue.price, venue.districtId)
  const wk = activeWeekendSpecial(g, venue.districtId)
  const wkMul = wk?.effect === 'encounter2x' ? (districtEventsCompleted(g, venue.districtId) ? 2.4 : 2) : wk?.effect === 'artCircleAccess' ? 1.4 : 1
  const encounterPct = Math.round(Math.min(0.95, venueEncounterChance(g, venue) * wkMul) * 100)
  const today = dayKey(g)
  const month = Math.floor(g.week / 4)

  if (venue.kind !== 'shop' && g.cash < 0 && (venue.price >= 2000 || venue.nightOnly || !!venue.require?.netWorth)) {
    return { available: false, reason: '负债期间高阶场合受限（需先回正现金）', price, encounterPct }
  }
  if (venue.nightOnly && g.session !== 'night' && g.phase !== 'weekend') {
    return { available: false, reason: '仅夜盘', price, encounterPct }
  }
  if (venue.limit === 'month' && g.venueLog.monthly[venue.id] === month) {
    return { available: false, reason: '本月已去过', price, encounterPct }
  }
  if ((venue.limit === 'day' || venue.kind === 'rest') && g.venueLog.daily[venue.id] === today) {
    return { available: false, reason: '今日已去过', price, encounterPct }
  }
  if (venue.require?.netWorth) {
    const hasTicket = venue.id === 'privateBanquet' &&
      (g.unlockedMilestones?.includes(500_000) || hasStatUnlock(g, 'background', 50))
    const req = venue.id === 'privateBanquet' && hasEquipmentSet(g, 'bundGent') ? 1_000_000 : venue.require.netWorth
    if (!hasTicket && netWorth(g) < req) {
      return { available: false, reason: `🔒 净资产 ≥ ¥${Math.round(req / 10000)} 万`, price, encounterPct }
    }
  }
  if (venue.require?.ability && g.stats.ability < venue.require.ability) {
    return { available: false, reason: `🔒 能力 ≥ ${venue.require.ability}`, price, encounterPct }
  }
  if (venue.kind !== 'shop') {
    if (g.energy < venue.energy) return { available: false, reason: '精力不足', price, encounterPct }
    if (g.cash < price) return { available: false, reason: '现金不足', price, encounterPct }
  }
  return { available: true, price, encounterPct }
}

function rollDistrictEncounter(
  g: Game,
  districtId: DistrictId,
  encounterMul: number,
  stylePlace: string,
  minTier?: 'purple',
): { newNpcId?: string; familiarNpcId?: string } {
  const district = districtById[districtId]
  const rng = sequence(g.rng)
  const highTiers: NpcTier[] = ['purple', 'gold', 'red']
  const wk = activeWeekendSpecial(g, districtId)
  const sightings = g.phase === 'weekend'
    ? weekendSightingsForWeek(g).filter(s => s.districtId === districtId).map(s => s.npc.id)
    : []
  const artIds = new Set(['g03', 'p06', 'b10', 'n11'])
  const candidates = roster.filter(n => {
    if (g.contacts[n.id]) return false
    const inDistrict = n.district === district.name || (wk?.effect === 'artCircleAccess' && artIds.has(n.id))
    if (!inDistrict) return false
    if (!eligible(g, n)) return false
    return !minTier || highTiers.includes(n.tier)
  })
  const tierWeights: Record<NpcTier, number> = { red: 1, gold: 2, purple: 4, blue: 7, normal: 10 }
  const wkMul = wk?.effect === 'encounter2x' ? (districtEventsCompleted(g, districtId) ? 2.4 : 2) : sightings.length ? 1.5 : 1
  const prob = Math.min(0.95, venueEncounterChance(g, { encounterMul }) * wkMul)
  let newNpcId: string | undefined
  let familiarNpcId: string | undefined

  if (candidates.length && rng.next() < prob) {
    const weighted = candidates.map(n => ({
      n,
      w: tierWeights[n.tier] * (n.encounterPlace === stylePlace ? 2 : 1) * (sightings.includes(n.id) ? 3 : 1),
    }))
    let draw = rng.next() * weighted.reduce((sum, x) => sum + x.w, 0)
    const picked = (weighted.find(x => (draw -= x.w) < 0) ?? weighted[weighted.length - 1]).n
    unlock(g, picked.id)
    newNpcId = picked.id
  } else {
    const familiars = roster.filter(n => n.district === district.name && g.contacts[n.id])
    if (familiars.length && rng.next() < 0.3) {
      const f = familiars[Math.floor(rng.next() * familiars.length)]
      g.contacts[f.id] = Math.min(intelTuning.maxIntimacy, g.contacts[f.id] + 1)
      checkBondStories(g, f.id)
      familiarNpcId = f.id
    }
  }
  g.rng = rng.state
  return { newNpcId, familiarNpcId }
}

function emitHouseTourRumor(g: Game): string {
  const homes = ['al1', 'al2', 'al3', 'al4']
  const hPick = rumorHash(g.seed, 'houseTour', g.week, 'pick', String(g.tick))
  const assetId = homes[hPick % homes.length]
  const exact = exactReturn(g, assetId, 2)
  const truthDir: 1 | -1 = exact.totalReturn >= 0 ? 1 : -1
  const truthStr = nonZeroStrength(exact.totalReturn)
  const h = rumorHash(g.seed, 'b09', g.week, 'rumor', assetId)
  const filtered = applyRumorFilter(truthDir, truthStr, 'blue', g.contacts.b09 ?? 1, 'rumor', h)
  const name = assetById[assetId].name
  const quote = `学区房看房团听温如玉口径：${name} 未来两周偏${filtered.direction > 0 ? '强' : '弱'}（${tierArrows(filtered.direction, filtered.strength)}）。`
  const now = clock(g)
  addSignal(g, {
    source: 'npc',
    sourceId: 'b09',
    topic: 'rumor',
    assetId,
    direction: filtered.direction,
    strength: filtered.strength,
    confidence: filtered.confidence,
    from: now,
    until: now + 2 * TICKS,
    truth: truthDir,
    quote,
    timingLabel: '两周内',
  })
  return `${name} ${tierArrows(filtered.direction, filtered.strength)}`
}

const hiddenById = Object.fromEntries(hiddenDistrictVenues.map(v => [v.id, v])) as Record<string, Venue>

export function strollPlace(g: Game, placeId: PlaceId, activityId: string) {
  const gear = equipmentById[activityId]
  const resolvedVenueId = venueById[activityId] ? activityId : legacyVenueAlias[activityId]
  const hiddenVenue = hiddenById[activityId]
  const venue = resolvedVenueId
    ? venueById[resolvedVenueId]
    : hiddenVenue && districtFamiliarity(g, hiddenVenue.districtId).hasHiddenVenue
      ? hiddenVenue
      : undefined
  const districtId: DistrictId = gear
    ? (venueById[gear.shopId]?.districtId ?? normalizeDistrict(placeId))
    : venue
      ? venue.districtId
      : normalizeDistrict(placeId)

  if (!gear && !venue) return announce(g, '活动不可用或装备已持有')
  if (gear && g.equipment.includes(gear.id)) return announce(g, '该装备已持有')

  g.districtVisits ??= { bund: 0, lujiazui: 0, jingan: 0, wutong: 0, zhangjiang: 0, qiantan: 0 }
  g.visitedVenues ??= []

  if (gear) {
    const discount = g.cityBuffs.gearDiscount ?? 1
    const cost = Math.round(purchasePrice(g, gear.price, districtId) * discount)
    if (g.energy < 1 || g.cash < cost) return announce(g, '精力或现金不足')
    g.energy -= 1
    g.cash -= cost
    g.ledger.equipment += cost
    delete g.cityBuffs.gearDiscount
    g.equipment.push(gear.id)
    for (const k of statKeys) gain(g, k, gear.bonus[k] ?? 0)
    g.venueLog.strollCount++
    g.districtVisits[districtId] = (g.districtVisits[districtId] ?? 0) + 1

    const enc = rollDistrictEncounter(g, districtId, 0.8, 'mall')
    const evt = maybeTriggerCityEvent(g, districtId, gear.id)
    progressCommissions(g, { type: 'stroll', districtId, isWeekend: g.phase === 'weekend' })
    checkAchievements(g)
    let summary = `${gear.name} · 花费 ¥${cost.toLocaleString('zh-CN')}`
    if (enc.newNpcId) summary += ` · 结识 ${npcById[enc.newNpcId].name}`
    else if (enc.familiarNpcId) summary += ` · 偶遇 ${npcById[enc.familiarNpcId].name}（亲密 +1）`
    g.lastStroll = {
      id: g.noticeId + 1,
      districtId,
      venueId: gear.id,
      summary,
      newNpcId: enc.newNpcId,
      familiarNpcId: enc.familiarNpcId,
      cityEventTriggered: !!evt,
    }
    report(g, summary)
    return
  }

  // 场所活动
  const v = venue!
  if (v.kind === 'shop') return announce(g, '请选择要购买的装备')
  const status = venueAvailability(g, v)
  if (!status.available) return announce(g, status.reason ?? '当前不可前往')

  const cost = status.price
  g.energy -= v.energy
  g.cash -= cost
  g.ledger.services += cost
  const today = dayKey(g)
  const month = Math.floor(g.week / 4)
  if (v.limit === 'day' || v.kind === 'rest') g.venueLog.daily[v.id] = today
  if (v.limit === 'month') g.venueLog.monthly[v.id] = month
  g.venueLog.strollCount++
  g.districtVisits[districtId] = (g.districtVisits[districtId] ?? 0) + 1

  const isFirstVisit = !g.visitedVenues.includes(v.id)
  if (isFirstVisit) g.visitedVenues.push(v.id)

  const wk = activeWeekendSpecial(g, districtId)
  const wkXpMul = wk?.effect === 'extraXp50' ? (districtEventsCompleted(g, districtId) ? 2 : 1.5) : 1
  const trainMul = (v.kind === 'train' && hasEquipmentSet(g, 'zhangjiangGeek') ? 1.2 : 1) * wkXpMul
  train(g, v.xp, trainMul)
  if (v.recover > 0) g.energy = Math.min(maxEnergy(g), g.energy + v.recover)

  let extraNote = ''
  if (v.special === 'freeSwap') {
    g.incensePity = true
    extraNote = ' · 下次商K/牌局保底对子'
  } else if (v.special === 'houseRumor') {
    extraNote = ' · 房产传闻：' + emitHouseTourRumor(g)
  } else if (v.special === 'artDiscountRoll') {
    const rng = sequence(g.rng)
    const artChance = wk?.effect === 'discount15AndArt' ? 0.35 : 0.1
    if (rng.next() < artChance) {
      if (g.inventory.length < maxCards(g)) {
        g.inventory.push('discount')
        if (!g.collection.includes('discount')) g.collection.push('discount')
        extraNote = ' · 淘到“八五折扫货”'
      } else {
        g.pendingCard = 'discount'
        extraNote = ' · 淘到“八五折扫货”（请替换手牌）'
      }
    }
    g.rng = rng.state
  }
  if (wk?.effect === 'freeCollectibleRumor') {
    extraNote += ' · 周末预展风声：' + emitHouseTourRumor(g)
  }

  const enc = rollDistrictEncounter(g, districtId, v.encounterMul, v.stylePlace, v.minTier)
  const evt = g.pendingCard ? null : maybeTriggerCityEvent(g, districtId, v.id, isFirstVisit)
  progressCommissions(g, { type: 'stroll', districtId, isWeekend: g.phase === 'weekend' })
  checkAchievements(g)
  let summary = `${v.name} · 花费 ¥${cost.toLocaleString('zh-CN')}${extraNote}`
  if (enc.newNpcId) summary += ` · 结识 ${npcById[enc.newNpcId].name}`
  else if (enc.familiarNpcId) summary += ` · 偶遇 ${npcById[enc.familiarNpcId].name}（亲密 +1）`
  g.lastStroll = {
    id: g.noticeId + 1,
    districtId,
    venueId: v.id,
    summary,
    newNpcId: enc.newNpcId,
    familiarNpcId: enc.familiarNpcId,
    cityEventTriggered: !!evt,
  }
  report(g, summary)
}

export function npcTopicsUsedThisWeek(g: Game, npcId: string): number[] {
  const rec = g.npcMeetCounts?.[npcId]
  if (rec && rec.week === g.week) return rec.topics
  return []
}

export function isNpcOnCooldown(g: Game, npcId: string): boolean {
  const cap = weeklyMeetingsCap(g)
  const rec = g.npcMeetCounts?.[npcId]
  if (rec && rec.week === g.week) return rec.count >= cap
  const last = g.npcCooldown[npcId]
  return last !== undefined && g.week - last < intelTuning.meetingCooldownWeeks && cap <= 1
}

export function interactNpc(g: Game, npcId: string, topicIndex: number, assetId?: string) {
  const n = npcById[npcId]
  const meta = topicMeta[topicIndex]
  if (!n || !g.contacts[npcId] || !Number.isInteger(topicIndex) || !meta) {
    return announce(g, '请先结识人物并选择话题')
  }
  if (isNpcOnCooldown(g, npcId)) {
    return announce(g, n.name + '本周约见次数已满，下周再来')
  }
  const usedTopics = npcTopicsUsedThisWeek(g, npcId)
  if (usedTopics.includes(topicIndex)) {
    return announce(g, `本周已和${n.name}聊过「${meta.label}」，换个话题吧`)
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
  const free = hasPassive(g, 'freeRide') && ['外滩', '陆家嘴'].includes(n.district) && rng.next() < 0.2
  if (!free) g.energy--
  const charmChance = hasStatUnlock(g, 'charm', 25) ? Math.min(1, (g.stats.charm / 100) * 2) : g.stats.charm / 100
  const charmBonus = g.stats.charm >= 70 || (g.stats.charm >= 35 && rng.next() < charmChance) ? 1 : 0
  g.rng = rng.state

  const { signal } = generateNpcSignal(g, npcId, meta.id, assetId)
  g.npcCooldown[npcId] = g.week
  g.npcMeetCounts ??= {}
  const prevRec = g.npcMeetCounts[npcId]?.week === g.week ? g.npcMeetCounts[npcId] : { week: g.week, count: 0, topics: [] }
  g.npcMeetCounts[npcId] = { week: g.week, count: prevRec.count + 1, topics: [...prevRec.topics, topicIndex] }

  const nextIntimacy = Math.min(intelTuning.maxIntimacy, intimacy + 1 + charmBonus)
  g.contacts[npcId] = nextIntimacy
  const xpGain = Math.round(10 * trainingMultiplier(g))
  train(g, Object.fromEntries(n.focusStats.map(k => [k, 10])))
  checkBondStories(g, npcId)
  checkAchievements(g)

  g.lastMeeting = {
    id: g.noticeId + 1,
    npcId,
    signalId: signal.id,
    topic: meta.id,
    xpGain,
    intimacyGain: nextIntimacy - intimacy,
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
