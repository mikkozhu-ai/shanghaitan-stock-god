import { circles } from '../content/growth'
import { slotNames, type OutingSlot } from '../content/outing'
import { equipmentById, type GearSlot, type Venue } from '../content/places'
import { BARS_PER_DAY, BARS_PER_SESSION, TICKS } from './calendar'
import { announce, type Game } from './model'
import { hasStatUnlock } from './statUnlocks'

export interface Stop { day: number; slot: OutingSlot; venueId: string }
export interface Dinner extends Stop { week: number; host: string; target: string }
export interface OutingState {
  worn: Partial<Record<GearSlot, string>>
  weekly: Record<string, number>
  familiar: Record<string, number>
  failed: Record<string, number>
  cooling: Record<string, number>
  profitable: string[]
  dinners: Dinner[]
  attended: Record<string, string>
  sleepless: boolean
}
export const freshOuting = (): OutingState => ({
  worn: {}, weekly: {}, familiar: {}, failed: {}, cooling: {}, profitable: [], dinners: [], attended: {}, sleepless: false,
})
export const tradingReason = '盘中不能出门，收盘后再去'
export function outingSlot(g: Pick<Game, 'phase'>): OutingSlot | null {
  switch (g.phase) {
    case 'breakToNight': return 'evening'
    case 'breakToDay': return 'dawn'
    case 'weekend': return 'weekend'
    default: return null
  }
}
export function outingDay(g: Pick<Game,'tick'|'phase'>) {
  return g.phase === 'weekend' ? 5 : Math.floor(g.tick / BARS_PER_DAY) + Number(g.phase === 'breakToDay')
}
export const stopTick = (week: number, stop: Pick<Stop,'day'|'slot'>) => week * TICKS +
  (stop.slot === 'weekend' ? TICKS - 1 : stop.day * BARS_PER_DAY + (stop.slot === 'evening' ? BARS_PER_SESSION : 0) - 1)
export const atStop = (g: Game, stop: Stop) => outingSlot(g) === stop.slot && outingDay(g) === stop.day
export const stopLabel = (s: Pick<Stop,'day'|'slot'>) => s.slot === 'weekend' ? '周末' : '周' + '一二三四五'[s.day] + slotNames[s.slot]
export const requiredCircle = (g: Game, v: Venue) => v.id === 'privateBanquet' && hasStatUnlock(g,'background',50) ? v.circle - 1 : v.circle
export function doorReason(g: Game, v: Venue) {
  const slot = outingSlot(g)
  if (!slot) return tradingReason
  if (requiredCircle(g,v) > g.circle) return '需要' + circles[requiredCircle(g,v)].title
  if (v.hours.includes(slot)) return ''
  const stops = possibleStops(g.week, v).concat(possibleStops(g.week + 1, v).map(s => ({ ...s, nextWeek: true })))
  const next = stops.find(s => 'nextWeek' in s || stopTick(g.week,s) > g.week * TICKS + g.tick)
  return next ? '下次开放 · ' + ('nextWeek' in next ? '下周' : '') + stopLabel(next) : '休息中'
}
export function possibleStops(week: number, v: Venue): Stop[] {
  const stops: Stop[] = []
  for (let day = 0; day < 5; day++) {
    if (day && v.hours.includes('dawn')) stops.push({ day, slot: 'dawn', venueId: v.id })
    if (v.hours.includes('evening')) stops.push({ day, slot: 'evening', venueId: v.id })
  }
  if (week % 4 !== 3 && v.hours.includes('weekend')) stops.push({ day: 5, slot: 'weekend', venueId: v.id })
  return stops
}
export function noteDeparture(g: Game) {
  if (outingSlot(g) === 'dawn' && g.outing.worn.accessory !== 'watch') g.outing.sleepless = true
}
export function equip(g: Game, id: string) {
  if (!outingSlot(g)) return announce(g, '休市时可换装')
  const item = equipmentById[id]
  if (!item || !g.equipment.includes(id)) return announce(g,'尚未拥有这件行头')
  g.outing.worn[item.slot] = id
  announce(g, '已穿戴' + item.name)
}
