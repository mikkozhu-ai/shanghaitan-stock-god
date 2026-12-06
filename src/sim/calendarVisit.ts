import { assets } from '../content/assets'
import { outingRules } from '../content/outing'
import { venueById } from '../content/places'
import { calendarFor } from './cityCalendar'
import { addSignal } from './intel/signals'
import { nonZeroStrength } from './intel/truth'
import { announce, clock, type Game } from './model'
import { atStop, doorReason, outingSlot, tradingReason } from './outingClock'
import { finishOuting } from './outingReceipt'
import { strollPlace, venueAvailability } from './social'
import { maxEnergy } from './stats'
import { eventDrift } from './worldEvents'

export function attendCalendar(g: Game, id: string) {
  if (!outingSlot(g)) return announce(g,tradingReason)
  const e = calendarFor(g.seed,g.week).find(x => x.id === id && atStop(g,x))
  if (!e || g.outing.attended[g.tick]) return announce(g,'该活动不在当前时段或本时段已参加活动')
  const v = venueById[e.venueId], reason = doorReason(g,v)
  if (reason) return announce(g,reason)
  if (e.kind === 'marathon') {
    const status = venueAvailability(g,v)
    if (status.reason) return announce(g,status.reason)
    return strollPlace(g,v.districtId,v.id)
  }
  const before = g.energy
  let note = e.desc
  if (e.event) {
    if (g.energy < 1) return announce(g,'精力不足')
    const ev = e.event
    const asset = assets.reduce((a,b) => Math.abs(eventDrift(ev,a)) >= Math.abs(eventDrift(ev,b)) ? a : b)
    const drift = eventDrift(ev,asset), dir = Math.sign(drift) as -1|0|1
    note = '精力 −1 · 提前预告 · ' + asset.name + ' · ' + ev.title
    addSignal(g,{ source: 'calendar', sourceId: e.id, assetId: asset.id, direction: dir, strength: nonZeroStrength(drift),
      truth: dir, from: clock(g), until: ev.triggerTick+1, confidence: 1, quote: note })
    g.energy--
  } else if (e.kind === 'fair') {
    const gain = Math.min(outingRules.fairEnergy,maxEnergy(g)-g.energy)
    g.energy += gain; note = '精力 +' + gain
  }
  g.outing.attended[g.tick] = e.id
  finishOuting(g,v.districtId,v.id,{title:v.name + ' · ' + e.title, energy:g.energy-before, cash:0,
    notes:[e.event ? note.replace('精力 −1 · ','') : e.desc]})
}
