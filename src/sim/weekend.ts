import { cityEvents } from '../content/cityEvents'
import { districts, districtById, type DistrictId } from '../content/places'
import { roster, type Npc } from '../content/roster'
import {
  hiddenVenueByDistrict,
  weekendSpecialPool,
  weekendWeatherLabels,
  type WeekendSpecial,
} from '../content/weekendSpecials'
import type { Game } from './model'
import { sequence } from './rng'

/** T026 §4.1：纯确定性周末特色（按 seed + week 每周刷新，读档结果完全不变） */
export function weekendSpecialsForWeek(seed: number, week: number): Record<DistrictId, WeekendSpecial> {
  const out = {} as Record<DistrictId, WeekendSpecial>
  for (let i = 0; i < districts.length; i++) {
    const d = districts[i]
    const pool = weekendSpecialPool.filter(s => s.districtId === d.id)
    const rng = sequence((seed ^ Math.imul(week + 1, 0x45d9f3b) ^ Math.imul(i + 7, 0x9e3779b1)) >>> 0)
    out[d.id] = pool[Math.floor(rng.next() * pool.length)]
  }
  return out
}

export interface WeekendSighting {
  npc: Npc
  districtId: DistrictId
}

/** T026 §4.1：每周周末随机 2 位未结识人物出现在各自城区（今日出没） */
export function weekendSightingsForWeek(g: Pick<Game, 'seed' | 'week' | 'contacts'>): WeekendSighting[] {
  const uncontacted = roster.filter(n => !g.contacts[n.id])
  if (!uncontacted.length) return []
  const rng = sequence((g.seed ^ Math.imul(g.week + 11, 0x27d4eb2d) ^ 0x7f4a7c15) >>> 0)
  const pool = [...uncontacted]
  const picks: WeekendSighting[] = []
  const count = Math.min(2, pool.length)
  for (let i = 0; i < count; i++) {
    const idx = Math.floor(rng.next() * pool.length)
    const npc = pool.splice(idx, 1)[0]
    const d = districts.find(x => x.name === npc.district) ?? districts[0]
    picks.push({ npc, districtId: d.id })
  }
  return picks
}

/** 顶部周末栏位展示的城区与天气小标签 */
export function weekendHeaderFor(seed: number, week: number): { districtId: DistrictId; districtName: string; weather: string } {
  const rng = sequence((seed ^ Math.imul(week + 3, 0x85ebca6b)) >>> 0)
  const d = districts[Math.floor(rng.next() * districts.length)]
  const weather = weekendWeatherLabels[Math.floor(rng.next() * weekendWeatherLabels.length)]
  return { districtId: d.id, districtName: d.name, weather }
}

/** T026 §4.5：城区熟络度（5 解锁隐藏场所 / 15 本区消费 -10% / 30 本区人物结识门槛 -15%） */
export function districtFamiliarity(g: Pick<Game, 'districtVisits'>, districtId: DistrictId) {
  const visits = g.districtVisits?.[districtId] ?? 0
  return {
    visits,
    hasHiddenVenue: visits >= 5,
    hasDiscount: visits >= 15,
    hasThresholdCut: visits >= 30,
    hiddenVenue: hiddenVenueByDistrict[districtId],
  }
}

/** T026 §4.4：某区城市事件全部见过后，该区周末特色加成翻倍 */
export function districtEventsCompleted(g: Pick<Game, 'seenCityEvents'>, districtId: DistrictId): boolean {
  const seen = new Set(g.seenCityEvents ?? [])
  const required = cityEvents.filter(e => e.districtId === districtId)
  return required.length > 0 && required.every(e => seen.has(e.id))
}

export function activeWeekendSpecial(g: Pick<Game, 'seed' | 'week' | 'phase'>, districtId: DistrictId): WeekendSpecial | null {
  if (g.phase !== 'weekend') return null
  return weekendSpecialsForWeek(g.seed, g.week)[districtId] ?? null
}

export function districtIdOfNpc(npc: Npc): DistrictId {
  return (districts.find(d => d.name === npc.district) ?? districtById.bund).id
}
