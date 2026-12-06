import { beatOf } from '../content/beats'
import { circles } from '../content/growth'
import { outingRules as rules } from '../content/outing'
import { districtByName, venueById, venues } from '../content/places'
import { npcById, roster, type Npc } from '../content/roster'
import { BARS_PER_DAY, BARS_PER_SESSION } from './calendar'
import { calendarFor, currentEntry } from './cityCalendar'
import { changeReputation } from './derivedStats'
import { rumorHash } from './intel/rumor'
import { meetIntroduced, unlock } from './mail'
import { announce, clock, report, type Game } from './model'
import { atStop, doorReason, outingDay, outingSlot, requiredCircle, possibleStops, stopLabel, stopTick, tradingReason, type Stop } from './outingClock'
import { finishOuting } from './outingReceipt'
import { changeFavor, mealPrice, spendIntroductionFavor } from './relationships'
import { sequence, range } from './rng'
import { hasStatUnlock } from './statUnlocks'
import { eligible, contactThreshold } from './stats'

let scheduleSeed: number | undefined
const schedules = new Map<string,Stop[]>()
export function scheduleOf(g: Pick<Game,'seed'>, id: string): Stop[] {
  if (scheduleSeed !== g.seed) { schedules.clear(); scheduleSeed = g.seed }
  const cached = schedules.get(id)
  if (cached) return cached
  const n = npcById[id]
  if (!n) return []
  const rng = sequence(rumorHash(g.seed,id,0,'schedule','weekly'))
  const cap = Math.max(1,rules.introductionCircle[n.tier] + Number(n.tier !== 'normal' && n.tier !== 'blue'))
  const pool = venues.filter(v => v.districtId === districtByName[n.district].id && v.circle <= cap && v.id !== 'halfMarathon')
  function choose(stops: Stop[]) {
    const styled = stops.filter(s => venueById[s.venueId].stylePlace === n.encounterPlace)
    const choices = [...stops,...styled,...styled]
    return choices[Math.floor(rng.next()*choices.length)]
  }
  const stops = pool.flatMap(v => possibleStops(0,v))
  const weekdays = stops.filter(s => s.slot !== 'weekend')
  const first = choose(weekdays), second = choose(weekdays.filter(s => s.day !== first.day))
  const result = [first,second,choose(stops.filter(s => s.slot === 'weekend'))].sort((a,b) => a.day-b.day)
  schedules.set(id,result)
  return result
}
export function whoIsAt(g: Game, venueId: string) {
  if (!outingSlot(g)) return []
  const attendance = g.outing.attended[g.tick]
  const party = attendance && calendarFor(g.seed,g.week).find(e=>e.id===attendance && e.kind==='social' && atStop(g,e))
  return roster.filter(n => party && party.guests.includes(n.id) ? party.venueId === venueId :
    scheduleOf(g,n.id).some(s => s.venueId === venueId && atStop(g,s)))
}
const lowTier = (n: Npc) => n.tier === 'normal' || n.tier === 'blue'
const labels: Record<string,string> = { background:'背景', ability:'能力', charm:'魅力', vitality:'体力', wealth:'财力', netWorth:'净资产', fixedIncomePeak:'固收峰值', commodityTrades:'大宗成交', foreignProfit:'外股盈利', techProfit:'科技股盈利' }
export function requirements(g: Game, n: Npc) {
  return n.unlockReq.map(r => [...Object.entries(r.stats ?? {}), ...Object.entries(r).filter(([k]) => labels[k])]
    .map(([k,v]) => labels[k] + '≥' + contactThreshold(g,n,Number(v))).concat(r.holdings ? ['持有' + (r.count ?? 1) + '件' + (r.holdings === 'cards' ? '卡牌' : '藏品')] : []).join('、')).join(' 或 ')
}
export function approachReason(g: Game, venueId: string, id: string) {
  if (!outingSlot(g)) return tradingReason
  const n = npcById[id], v = venueById[venueId]
  if (!v || !n) return '场所或人物不可用'
  return doorReason(g,v) || (g.contacts[id] ? '已结识' : !lowTier(n) ? '需要熟人引荐'
    : !whoIsAt(g,venueId).some(p => p.id === id) ? '此刻不在场'
    : !eligible(g,n) ? requirements(g,n) : g.outing.failed[id] === g.week ? '下周再来' : g.energy < 1 ? '精力不足' : '')
}
export function approachChance(g: Game, n: Npc) {
  return Math.min(rules.cap,rules.approach + (g.outing.familiar[n.id] ?? 0) * rules.familiarity + g.stats.charm * rules.charm + (hasStatUnlock(g,'wealth',25) ? rules.wealth : 0)
    + (g.crew.some(id => npcById[id].district === n.district) ? rules.neighbor : 0) + (g.outing.worn.clothing === 'coat' ? rules.coat : 0))
}
export function approach(g: Game, venueId: string, id: string) {
  const reason = approachReason(g,venueId,id)
  if (reason) return announce(g,reason)
  const n = npcById[id], ok = range(g,0,1) < approachChance(g,n)
  g.energy--
  if (ok) unlock(g,id)
  else {
    g.outing.familiar[id] = (g.outing.familiar[id] ?? 0) + 1
    if (!currentEntry(g,venueId,'social')) g.outing.failed[id] = g.week
  }
  const v = venueById[venueId]
  finishOuting(g,v.districtId,v.id,{title:v.name, energy:-1, cash:0,
    people:ok ? '结识' + n.name + '，人情 ' + g.favor[id] : `没搭上话，混了个脸熟，下次 +${rules.familiarity * 100}%`})
}
export function introductionTargets(host: string) {
  const n = npcById[host]
  return n ? roster.filter(p => p.id !== host && !lowTier(p) && (p.district === n.district || beatOf(host).some(a => beatOf(p.id).includes(a)))) : []
}
export function introductionReason(g: Game, host: string, id: string) {
  const n = npcById[id]
  if (!n || !(g.contacts[host] >= 3) || !introductionTargets(host).some(p => p.id === id)) return '需要同圈子的朋友'
  if (g.contacts[id]) return '已经认识'
  if (g.outing.dinners.some(d => d.target === id)) return '已约好饭局'
  if ((g.outing.cooling[id] ?? 0) > g.week) return '第' + (g.outing.cooling[id]+1) + '周再约'
  if (g.circle < rules.introductionCircle[n.tier]) return '需要' + circles[rules.introductionCircle[n.tier]].title
  if (!eligible(g,n)) return requirements(g,n)
  const stops = scheduleOf(g,id)
  const minimum = Math.min(...stops.map(s=>requiredCircle(g,venueById[s.venueId])))
  if (g.circle < minimum) return '出没场所需要' + circles[minimum].title
  if (g.favor[host] < 2) return '需要引荐人 2 人情'
  return ''
}
export function introduce(g: Game, host: string, id: string) {
  const reason = introductionReason(g,host,id)
  if (reason) return announce(g,reason)
  const today = outingDay(g) + Number(g.phase === 'trading' && g.session === 'night' && g.tick % BARS_PER_DAY >= BARS_PER_SESSION + 6)
  // 已验证至少有一个可进入的固定出没点。已有饭局只占有限个时段。
  for (let week = g.week; ; week++) {
    const stop = scheduleOf(g,id).find(s => (week > g.week || s.day > today) && requiredCircle(g,venueById[s.venueId]) <= g.circle && !(s.slot === 'weekend' && week%4 === 3)
      && !g.outing.dinners.some(d=>d.week===week && d.day===s.day && d.slot===s.slot))
    if (!stop) continue
    spendIntroductionFavor(g,host)
    g.outing.dinners.push({ ...stop, week, host, target: id })
    report(g,'约好饭局 · 第' + (week+1) + '周 ' + stopLabel(stop) + ' · ' + npcById[id].name + ' · ' + venueById[stop.venueId].name)
    return
  }
}
export const dinnerTopics = ['聊行情','聊他的行业','聊共同的朋友']
export function dinnerRates(g: Game, host: string, id: string) {
  const base = rules.dinnerBase + (g.outing.worn.clothing === 'suit' ? rules.suit : 0)
  return [g.stats.ability*rules.marketAbility + g.reputation*rules.reputation,
    g.stats.ability*rules.industryAbility + (beatOf(id).some(a => g.outing.profitable.includes(a)) ? rules.profitable : 0),
    g.stats.charm*rules.friendCharm + g.contacts[host]*rules.intimacy].map(b => Math.min(rules.cap,base+b))
}
export function attendDinner(g: Game, venueId: string, id: string, topic: number) {
  if (!outingSlot(g)) return announce(g,tradingReason)
  const d = g.outing.dinners.find(s => s.week === g.week && s.target === id && s.venueId === venueId && atStop(g,s))
  if (g.outing.attended[g.tick]) return announce(g,'本时段已参加活动')
  if (!d || !Number.isInteger(topic) || !dinnerTopics[topic]) return announce(g,'此刻没有这场饭局')
  const reason = doorReason(g,venueById[venueId])
  if (reason) return announce(g,reason)
  const price = mealPrice(g,id)*rules.dinnerFactor
  if (g.cash < price || g.energy < 1) return announce(g,'精力或现金不足')
  g.energy--; g.cash -= price; g.ledger.services += price
  g.outing.attended[g.tick] = 'dinner-'+id
  const ok = range(g,0,1) < dinnerRates(g,d.host,id)[topic]
  if (ok) meetIntroduced(g,id)
  else g.outing.cooling[id] = g.week + rules.cooldown
  g.outing.dinners = g.outing.dinners.filter(s => s !== d)
  finishOuting(g,venueById[venueId].districtId,venueId,{title:venueById[venueId].name + ' · 饭局', energy:-1, cash:-price,
    people:ok ? '结识' + npcById[id].name : '未能结识，八周后再约'})
}
export function expireDinners(g: Game) {
  g.outing.dinners = g.outing.dinners.filter(d => {
    if (g.contacts[d.target]) return false
    if (stopTick(d.week,d) > clock(g)) return true
    changeFavor(g,d.host,-1)
    changeReputation(g,-1,'引荐爽约')
    report(g,'错过了与' + npcById[d.target].name + '的饭局 · 引荐人人情 −1 · 声望 −1')
    return false
  })
}
