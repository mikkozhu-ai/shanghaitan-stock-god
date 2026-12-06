import { equipment, equipmentById, venueById } from '../content/places'
import { npcById } from '../content/roster'
import { freshOuting } from './outingClock'
import { assetById, type Game } from './model'

export function migrateOuting(g: Game) {
  g.outing = freshOuting()
  for (const item of [...equipment].sort((a,b)=>a.price-b.price)) {
    if (g.equipment.includes(item.id)) g.outing.worn[item.slot] = item.id
  }
  const old = g as unknown as Record<string,unknown>
  for (const key of ['rested','traits','weekendSpecials','weekendSightings','districtFamiliarity']) delete old[key]
  delete g.lastStroll
  for (const [id,day] of Object.entries(g.venueLog.daily)) {
    if (venueById[id]?.limit==='week') g.outing.weekly[id] = Math.floor(day/5)
  }
  g.venueLog.daily = {}
}
export function validOuting(g: Game) {
  const o=g.outing
  return !!o && typeof o.sleepless==='boolean' &&
    Object.entries(o.worn).every(([slot,id])=>g.equipment.includes(id) && equipmentById[id]?.slot===slot) &&
    [o.weekly,o.failed,o.cooling,o.familiar].every(map=>map && Object.values(map).every(n=>Number.isInteger(n) && n>=0)) &&
    Object.values(o.attended).every(id=>typeof id==='string') && o.profitable.every(id=>Object.hasOwn(assetById,id)) &&
    o.dinners.every(d=>npcById[d.target] && g.contacts[d.host] && venueById[d.venueId]?.hours.includes(d.slot)
      && Number.isInteger(d.week) && d.week>=0 && Number.isInteger(d.day) && d.day>=0 && d.day<=5)
}
