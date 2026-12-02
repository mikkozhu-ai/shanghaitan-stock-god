import { assets, type Asset, type Sector } from '../content/assets'
import { macroTemplates, industryTemplates, companyTemplates, type MacroTemplate } from '../content/worldEvents'
import { sequence } from './rng'
import { TOTAL_WEEKS } from './macro'

export interface WorldEvent {
  layer: 'macro' | 'industry' | 'company'; title: string; week: number; sector?: Sector; assetId?: string
  impact: number; defaultLoss?: number; drift?: MacroTemplate['drift']
}
type Variant = Omit<WorldEvent, 'week'>
const macro: Variant[] = macroTemplates.map(t => ({ ...t, layer: 'macro', impact: 1 }))
const industry: Variant[] = industryTemplates.flatMap(t => t.sectors.map(sector =>
  ({ layer: 'industry' as const, title: sector + ' · ' + t.title, sector, impact: t.impact })))
const company: Variant[] = companyTemplates.flatMap(t => assets.filter(a =>
  t.categories.includes(a.category) || t.sectors?.includes(a.sector)).map(a =>
    ({ layer: 'company' as const, title: a.name + ' · ' + t.title, assetId: a.id, impact: t.impact, defaultLoss: t.defaultLoss })))
const phases = ['初步消息', '正式公告', '执行细则']
const levels = ['微弱', '温和', '明显', '强烈', '超预期']
function gcd(a: number, b: number): number { return b ? gcd(b, a % b) : a }
// 每层在整个生涯中按互质步长遍历组合。可按周随机访问，透视与真实结算共用同一条时间线。
function select(pool: Variant[], seed: number, index: number, week: number): WorldEvent {
  const count = pool.length * levels.length * phases.length
  const rng = sequence(seed)
  const start = Math.floor(rng.next() * count)
  let stride = 1 + Math.floor(rng.next() * (count - 1))
  while (gcd(stride, count) !== 1) stride++
  const slot = (start + stride * index) % count
  const t = pool[slot % pool.length]
  const level = Math.floor(slot / pool.length) % levels.length
  const phase = Math.floor(slot / (pool.length * levels.length))
  const factor = (.55 + .22 * level) * (.85 + .15 * phase)
  return {
    ...t, week, title: t.title + ' · ' + phases[phase] + '（' + levels[level] + '）', impact: t.impact * factor / 100,
    defaultLoss: t.defaultLoss && t.defaultLoss * factor
  }
}
export function eventsAt(seed: number, week: number): WorldEvent[] {
  if (week < 0 || week >= TOTAL_WEEKS) return []
  const events = [select(company, seed ^ 0x8247, week, week)]
  if (week % 2 === 0) events.unshift(select(macro, seed ^ 0xb176, week / 2, week))
  else events.unshift(select(industry, seed ^ 0x32cd, Math.floor(week / 2), week))
  return events
}
export function applies(e: WorldEvent, a: Asset) {
  return e.layer === 'macro' || (e.layer === 'industry' ? e.sector === a.sector : e.assetId === a.id)
}
export function eventDrift(e: WorldEvent, a: Asset) {
  return applies(e, a) ? e.impact * (e.drift?.[a.category] ?? 1) : 0
}
