import { quietLife } from '../../src/sim/lifeLine'
import { IntroductionProbe } from './introductionProbe'
import { outingRules } from '../../src/content/outing'
import { socialRules } from '../../src/content/social'
import { trainableStats } from '../../src/content/growth'
import { commissionById } from '../../src/content/commissions'
import { roster } from '../../src/content/roster'
import { progressCommissions } from '../../src/sim/bonds'
import { eligible } from '../../src/sim/stats'
import { cityEventById } from '../../src/content/cityEvents'
import { origins, type OriginId } from '../../src/content/origins'
import { venueById, venues, type Venue } from '../../src/content/places'
import { resolveCityEvent } from '../../src/sim/cityEvents'
import { confirmStatement, openNextSession, tickMarket } from '../../src/sim/market'
import { replaceCard } from '../../src/sim/minigameFlow'
import type { Game } from '../../src/sim/model'
import { interactNpc, strollPlace, venueAvailability } from '../../src/sim/social'
import { createGame } from '../../src/sim/state'
import { rankedContacts } from '../../src/sim/migrateSocial'
import { crewCost, mealPrice, mealReason, setCrew, treatMeal } from '../../src/sim/relationships'
import { resolveHardship } from '../../src/sim/hardship'
import { clock, passiveStrength } from '../../src/sim/model'
import { marketClosure } from '../../src/sim/calendar'
import { npcById, type PassiveEffect } from '../../src/content/roster'
import { assetById } from '../../src/sim/model'
import { closePosition, trade, netWorth } from '../../src/sim/trading'
import { gateProgress, xpCost } from '../../src/sim/training'
import { examReady, venueXp } from '../../src/sim/venueTraining'
import { approach, approachReason, attendDinner, introduce, introductionReason, introductionTargets, scheduleOf } from '../../src/sim/introductions'
import { outingSlot, atStop } from '../../src/sim/outingClock'
import { observe } from '../../src/sim/fieldResearch'
import { fieldDirections } from '../../src/content/fieldNotes'
import { projectBill } from '../../src/sim/billing'

const reserve = 3000
const reservedEnergy = (g: Game) => Number(g.outing.dinners.length > 0)
const tradingShare = .25
export const socialOrigins = ['coder', 'broker', 'retiree'] as const

function resolvePending(g: Game) {
  if (g.pendingCard) replaceCard(g, null)
  if (!g.pendingCityEvent) return
  const choices = cityEventById[g.pendingCityEvent.eventId].choices
  const affordable = choices.filter(c => (c.energyCost ?? 0) <= g.energy && (!c.cashCost || c.cashCost <= g.cash))
  if (!affordable.length) throw Error('无可结算选项 ' + g.pendingCityEvent.eventId)
  const choice = affordable.find(c => (c.cashCost ?? 0) <= Math.max(0, g.cash - reserve - reservedCash(g)) && (c.energyCost ?? 0) <= g.energy-reservedEnergy(g)) ?? affordable.at(-1) ?? choices.at(-1)!
  resolveCityEvent(g, choice.id)
}

function affordable(g: Game, v: Venue, budget: number) {
  const status = venueAvailability(g, v)
  return status.available && (v.recover >= v.energy || g.energy-v.energy >= reservedEnergy(g)) && (status.price === 0 || g.cash - status.price >= budget)
}

function chooseTraining(g: Game, budget: () => number) {
  const pool = venues.filter(v=>v.kind!=='game' && v.kind!=='shop')
  // 与旧脚本相同，优先补最低项。跳过满经验、当前无法突破的属性。
  if (g.stats.charm === 74 && g.xp.charm >= xpCost(74)) {
    for (const c of g.commissions ?? []) {
      const task = commissionById[c.templateId]
      if (task.kind === 'inspectAsset' && task.assetId) {
        progressCommissions(g, { type: 'inspectAsset', assetId: task.assetId })
      } else if (task.kind === 'strollDistrict' || (task.kind === 'visitDistrictWeekend' && g.phase === 'weekend')) {
        const venue = pool.find(v => v.districtId === task.districtId && v.kind !== 'shop' && affordable(g,v,budget()))
        if (venue) return venue
      }
    }
  }
  const keys = [...trainableStats].sort((a, b) => g.stats[a] - g.stats[b])
  for (const key of keys) {
    if (g.stats[key] >= 100 || (gateProgress(g, key) && g.xp[key] >= xpCost(g.stats[key]))) continue
    const candidates = pool.filter(v => (v.xp[key] ?? 0) > 0 && affordable(g,v,budget()))
    const efficiency = (v: Venue) => (venueXp(g, v)[key] ?? 0) / Math.max(1, v.energy)
    candidates.sort((a, b) => efficiency(b) - efficiency(a) || a.price - b.price)
    if (candidates.length) return candidates[0]
  }
  return undefined
}

const dinnerBill = (g: Game, id: string) => mealPrice(g,id) * outingRules.dinnerFactor
const reservedCash = (g: Game) => g.outing.dinners.reduce((sum,d) => sum + dinnerBill(g,d.target),0)
const purpleContacts = (g: Game) => Object.keys(g.contacts).filter(id => npcById[id].tier === 'purple').length
const highContacts = (g: Game) => Object.keys(g.contacts).filter(id => ['purple','gold','red'].includes(npcById[id].tier)).length

function managePositions(g: Game) {
  const now = clock(g)
  const signals = g.signals.filter(s => (s.source === 'field' || (s.source === 'npc' && s.sourceId && g.contacts[s.sourceId])) && !s.calm && s.direction && s.until > now)
  for (const [id,p] of Object.entries(g.positions)) {
    const s = [...signals].reverse().find(s => s.assetId === id)
    if ((!s || (s.direction > 0) !== (p.side === 'long') || !signals.some(s => s.id === p.signalId)) && !marketClosure(assetById[id].category,g)) closePosition(g,id)
  }
  for (const s of [...signals].reverse()) {
    const a = assetById[s.assetId]
    if (Object.keys(g.positions).length >= 3) break
    if (a.down || g.positions[a.id] || marketClosure(a.category,g) || g.cash < reserve) continue
    if (g.outing.dinners.length && g.cash * (1-tradingShare) < reservedCash(g)) continue
    trade(g,a.id,s.direction > 0 ? 'long' : 'short',1,tradingShare)
  }
}

interface Agenda { researchWeek:number; approachWeek:number; spent:number; ceiling:number; dinnersPaid:number; firstDinner:number; probe?:IntroductionProbe }
function act(g: Game, informed: boolean, agenda: Agenda) {
  let asks = 0
  resolvePending(g)
  if (g.pendingCityEvent) return asks
  // 做交易的玩家预留一笔普卡借款，避免贷款请求出现后仍把现金花在饭局上。
  const budget = () => Math.max((informed ? socialRules.hardship.normal : reserve) + reservedCash(g), g.cash - Math.max(0,agenda.ceiling - agenda.spent))
  function outing(action: () => void) {
    const before = g.ledger.services
    action()
    agenda.spent += g.ledger.services - before
    resolvePending(g)
  }
  const next = rankedContacts(g)
  if (next.some(id => !g.crew.includes(id)) && g.energy-crewCost(g,next).energy >= reservedEnergy(g)) setCrew(g,next)
  if (g.hardship && informed) {
    const mail = g.inbox.find(m => m.id === g.hardship!.mailId)!
    const cost = mail.choices![0].value
    if (g.cash - reservedCash(g) >= cost) resolveHardship(g, mail.id,'full')
    else if (netWorth(g) < cost) resolveHardship(g,mail.id,'decline')
  }
  const slot = outingSlot(g)
  if (slot) {
    agenda.probe?.inspect(g,g.cash-reservedCash(g),id=>dinnerBill(g,id))
    for (const host of Object.keys(g.contacts).filter(id=>g.contacts[id]>=3 && g.favor[id]>=2)) {
      const target=introductionTargets(host).find(n=>!introductionReason(g,host,n.id) && g.cash - reservedCash(g) >= dinnerBill(g,n.id))
      if (target) {
        introduce(g,host,target.id)
        agenda.probe?.booked(target.id)
      }
    }
    for (const d of [...g.outing.dinners]) if (d.week===g.week && atStop(g,d)) {
      const before = g.ledger.services
      attendDinner(g,d.venueId,d.target,0)
      const paid = g.ledger.services - before
      agenda.dinnersPaid += paid
      if (paid > 0) agenda.probe?.paid(d.target,!!g.contacts[d.target])
      if (g.contacts[d.target]) agenda.firstDinner = Math.min(agenda.firstDinner,g.week+1)
      resolvePending(g)
    }
    for (const v of venues.filter(v=>v.kind==='rest')) {
      if (g.energy<12 && affordable(g,v,budget())) { outing(()=>strollPlace(g,v.districtId,v.id)) }
    }
    if (g.energy > reservedEnergy(g) && agenda.approachWeek!==g.week) {
      for (const n of roster) {
        if (g.contacts[n.id] || !['normal','blue'].includes(n.tier) || !eligible(g,n)) continue
        const stop=scheduleOf(g,n.id).find(s=>atStop(g,s))
        if (!stop || approachReason(g,stop.venueId,n.id)) continue
        approach(g,stop.venueId,n.id); agenda.approachWeek=g.week; resolvePending(g); break
      }
    }
    if (informed && g.energy > reservedEnergy(g) && agenda.researchWeek!==g.week) {
      observe(g,fieldDirections[(g.week+g.seed)%fieldDirections.length].id); agenda.researchWeek=g.week; resolvePending(g)
    }
  }
  for (const c of g.commissions ?? []) {
    const t = commissionById[c.templateId]
    if (t.kind === 'inspectAsset') progressCommissions(g, { type:'inspectAsset', assetId:t.assetId! })
    if (t.kind === 'strollDistrict' || (t.kind === 'visitDistrictWeekend' && g.phase === 'weekend')) {
      const v = venues.filter(v => v.kind !== 'shop' && v.kind !== 'game' && v.districtId === t.districtId && affordable(g,v,budget())).sort((a,b)=>a.price-b.price)[0]
      if (v) { outing(()=>strollPlace(g,v.districtId,v.id)) }
    }
  }
  while (!g.pendingCityEvent && g.energy > reservedEnergy(g)) {
    let venue: Venue | undefined
    if (examReady(g) && affordable(g,venueById.cfaNight,budget())) venue = venueById.cfaNight
    else if (!g.visitedVenues?.includes('halfMarathon') && affordable(g,venueById.halfMarathon,budget())) venue = venueById.halfMarathon
    else if (g.lastExerciseWeek !== g.week && affordable(g,venueById.training,budget())) venue = venueById.training
    if (!venue) {
      const contacts = Object.keys(g.contacts).sort((a,b) => Number(g.crew.includes(b)) - Number(g.crew.includes(a)) || g.contacts[b] - g.contacts[a])
      const contact = contacts.find(id => g.favor[id] > 0)
      if (contact) { interactNpc(g, contact, g.contacts[contact] >= 2 ? 1 : 0); asks++; continue }
      const guest = contacts.find(id => !mealReason(g,id) && g.cash - mealPrice(g,id) >= budget())
      if (guest) { outing(()=>treatMeal(g,guest)); continue }
      if (!slot) break
      venue = chooseTraining(g,budget)
    }
    if (!venue) break
    const selected = venue
    outing(()=>strollPlace(g,selected.districtId,selected.id))
  }
  return asks
}

export function socialSample(origin: OriginId, seed: number, informed = false, frugal = false) {
  const o = origins[origin]
  const g = createGame({ origin, name: '测', age: o.defaultAge, avatar: o.avatars.m }, seed)
  const start = { ...g.stats }
  let gain12: number[] = [], max48 = 0, first100 = Infinity
  let all75 = false, circle = 0, multiple = 0
  let asks = 0, first3 = Infinity, first4 = Infinity, first5 = Infinity, strength = 0
  let known12=0, known48=0, known240=0, highTier=0, departures=0, hits=0, settled=0
  const reviews=new Set<string>()
  const checkpoints: {week:number;multiple:number;circle:number;reputation:number;known:number;highTier:number;dinnersPaid:number;strength:number}[]=[]
  const agenda:Agenda={researchWeek:-1,approachWeek:-1,spent:0,ceiling:Infinity,dinnersPaid:0,firstDinner:Infinity}
  let month=-1
  const probe = frugal ? new IntroductionProbe() : undefined
  let entryWeek = Infinity, purpleWithin96 = 0
  const horizon = () => frugal && entryWeek <= 480 ? Math.max(480, entryWeek + 96) : informed ? 480 : 240
  while (g.week < horizon()) {
    quietLife(g)
    if (g.circle >= 1 && g.week < 480) entryWeek = Math.min(entryWeek,g.week+1)
    agenda.probe = Number.isFinite(entryWeek) && g.week+1 <= entryWeek+96 ? probe : undefined
    if (g.pendingStatement) { confirmStatement(g); continue }
    if (!g.closed || ['weekend','breakToNight','breakToDay'].includes(g.phase)) {
      if (frugal && month!==Math.floor(g.week/4)) { month=Math.floor(g.week/4); agenda.spent=0; agenda.ceiling=projectBill(g).income.salary*.3 }
      const before=g.venueLog.strollCount
      const count = act(g, informed,agenda)
      if (g.week>=47 && g.week<240) departures+=g.venueLog.strollCount-before
      if (g.week >= 47 && g.week < 240) asks += count
    }
    if (frugal && g.week+1 <= entryWeek+96) purpleWithin96 = purpleContacts(g)
    if (informed && !g.closed) managePositions(g)
    resolvePending(g)
    const highest = Math.max(...Object.values(g.contacts))
    if (highest >= 3) first3 = Math.min(first3,g.week+1)
    if (highest >= 4) first4 = Math.min(first4,g.week+1)
    if (highest >= 5) first5 = Math.min(first5,g.week+1)
    if (g.week < 240 && first100 === Infinity && trainableStats.some(k => g.stats[k] === 100)) first100 = g.week + 1
    if (g.closed) { openNextSession(g); continue }
    while (!g.closed) { tickMarket(g); if (g.pendingCard) replaceCard(g,null) }
    if (informed) for (const s of g.signals) if (s.source==='field' && s.result && !reviews.has(s.id)) {
      reviews.add(s.id); settled++; if (s.result==='hit') hits++
    }
    if (g.pendingStatement) {
      const known=Object.keys(g.contacts).length
      if (g.week===11) known12=known
      if (g.week===47) known48=known
      if ([143,239,479].includes(g.week)) checkpoints.push({week:g.week+1,multiple:netWorth(g)/g.startingWorth,circle:g.circle,reputation:g.reputation,known,highTier:highContacts(g),dinnersPaid:agenda.dinnersPaid,
        strength:g.crew.reduce((s,id)=>s+passiveStrength(g,npcById[id].passiveEffect as PassiveEffect),0)/g.crew.length})
      if (g.week===239) {
        known240=known
        highTier=Object.keys(g.contacts).filter(id=>['purple','gold','red'].includes(npcById[id].tier)).length
      }
      if (g.week === 11) gain12 = trainableStats.map(k => g.stats[k] - start[k])
      if (g.week === 239) {
        strength = g.crew.reduce((sum,id) => sum + passiveStrength(g,npcById[id].passiveEffect as PassiveEffect),0) / g.crew.length
        all75 = trainableStats.every(k => g.stats[k] >= 75)
        circle = g.circle
        multiple = netWorth(g) / g.startingWorth
      }
      if (g.week === 47) max48 = Math.max(...trainableStats.map(k => g.stats[k]))
    }
  }
  return { blockers:probe?.summary(), entryWeek, firstDinner:agenda.firstDinner, purpleWithin96, known12,known48,known240,highTier,departures:departures/193,accuracy:hits/Math.max(1,settled),hits,settled,checkpoints, asks: asks / 193, first3, first4, first5, strength, gain12, max48, first100, all75, circle, multiple }
}
