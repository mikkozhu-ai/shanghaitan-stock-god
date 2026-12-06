import { calendarCopy, type CalendarKind } from '../content/cityCalendar'
import { outingRules } from '../content/outing'
import { districtByName, venues, venueById } from '../content/places'
import { roster } from '../content/roster'
import { TICKS } from './calendar'
import { possibleStops, atStop, stopTick, type Stop } from './outingClock'
import { sequence } from './rng'
import { eventsAt, type WorldEvent } from './worldEvents'
import type { Game } from './model'

export interface CityEntry extends Stop {
  id: string; week: number; kind: CalendarKind; title: string; desc: string; guests: string[]; event?: WorldEvent
}
export function calendarFor(seed: number, week: number): CityEntry[] {
  const rng = sequence(seed ^ Math.imul(week + 1, 0x85ebca6b))
  const pick = <T,>(pool: readonly T[]) => pool[Math.floor(rng.next() * pool.length)]
  const rows: CityEntry[] = []
  function add(kind: CalendarKind, venueId: string, stops: Stop[], event?: WorldEvent) {
    if (!stops.length) return
    const stop = pick(stops), [title, desc] = pick<readonly [string,string]>(calendarCopy[kind])
    const guests: string[] = []
    if (kind === 'social') {
      const v = venueById[venueId]
      const pool = roster.filter(n => districtByName[n.district].id !== v.districtId && (v.circle <= 1 || !['normal','blue'].includes(n.tier))).map(n => n.id)
      const count = pick([3,4])
      while (guests.length < count) guests.push(pool.splice(Math.floor(rng.next() * pool.length),1)[0])
    }
    rows.push({ ...stop, venueId, week, id: week + '-' + rows.length, kind, title, desc, event, guests })
  }
  const marketVenue = pick(['teaTalk','techSalon','coffee'])
  const marketStops = possibleStops(week,venueById[marketVenue])
  const hits = [...eventsAt(seed,week), ...eventsAt(seed,week + 1)].filter(e => marketStops.some(s => {
    const lead = e.triggerTick - stopTick(week,s)
    return lead > 0 && lead <= TICKS
  }))
  if (hits.length) {
    const event = pick(hits)
    add('market',marketVenue,marketStops.filter(s => {
      const lead = event.triggerTick - stopTick(week,s)
      return lead > 0 && lead <= TICKS
    }),event)
  }
  if (week % outingRules.marathonInterval === 0) add('marathon','halfMarathon',possibleStops(week,venueById.halfMarathon))
  const count = pick([2,3,4])
  while (rows.length < count) {
    const kind = pick(['social','sale','fair'] as const)
    const pool = venues.filter(v => kind === 'sale' ? v.kind === 'shop' : kind === 'fair' ? v.id === 'templeIncense' : v.kind === 'social')
    const v = pick(pool.filter(v => possibleStops(week,v).length))
    add(kind,v.id,possibleStops(week,v))
  }
  return rows.sort((a,b) => stopTick(week,a) - stopTick(week,b))
}
export function currentEntry(g: Game, venueId: string, kind: CalendarKind) {
  const id = g.outing.attended[g.tick]
  return id && calendarFor(g.seed,g.week).find(e => e.id === id && e.kind === kind && e.venueId === venueId && atStop(g,e))
}
