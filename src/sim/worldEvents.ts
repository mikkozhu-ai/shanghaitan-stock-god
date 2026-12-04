import { assets, type Asset } from '../content/assets'
import {
  moveCurve, moveLag, movePct,
  type DigestionCurve, type Exposure, type MoveSpec, type Scenario, type SpecialGroup,
} from '../content/eventPrototype'
import { prototypes, type EventLayer } from '../content/worldEvents'
import { BARS_PER_DAY, DAYS_PER_WEEK, TICKS, activeBars, BARS_PER_SESSION, isMarketOpen, sessionAt } from './calendar'
import { sequence } from './rng'
import { TOTAL_WEEKS } from './macro'

const sessions = ['盘前', '盘中', '盘后'] as const
type Session = typeof sessions[number]
export interface WorldEvent {
  layer: EventLayer
  number: number
  variant: number
  title: string
  week: number
  session: Session
  expectation: string
  triggerTick: number
  durationDays: number
  assetId?: string
  impact: number
  defaultLoss?: number
}
// 旧档邮件仍按原来的公司、赛道和宏观范围定位。
export interface LegacyEvent { layer: EventLayer; sector?: string; assetId?: string; title: string; week: number }
export function firstTradableBar(e: WorldEvent, category: Asset['category']) {
  const tick = e.triggerTick + Number(e.session === '盘后')
  return isMarketOpen(category, sessionAt(tick)) ? tick : tick + BARS_PER_SESSION - tick % BARS_PER_SESSION
}
const durationRanges = { company: [1, 3], industry: [3, 7], macro: [7, 20] } as const

function assetGroup(a: Asset): SpecialGroup | undefined {
  if (a.sector === '主权国债') return 'govt'
  if (a.sector === '银行存单') return 'cds'
  if (a.down) return 'homes'
  if (a.sector === '绝版卡牌' || a.sector === '高端画作') return 'collectibles'
  if (a.risk && a.risk >= .01) return 'lowCredit'
  return undefined
}

interface CompiledExposure { pct: number; lagDays: number; curve: DigestionCurve }
// 五级严格优先级：单标 id > 细分行业 sector > 特殊组 SpecialGroup > 共同因子 factorSector > 大类 category
function compileExposure(a: Asset, s: Scenario): CompiledExposure {
  const group = assetGroup(a)
  const spec: MoveSpec | undefined =
    s.moves[a.id as Exposure] ??
    s.moves[a.sector] ??
    (group ? s.moves[group] : undefined) ??
    s.moves[a.factorSector] ??
    s.moves[a.category]
  return {
    pct: movePct(spec),
    lagDays: moveLag(spec),
    curve: moveCurve(spec, s.curve),
  }
}

// 预编译到 52 个可交易标的，报价、邮件和调研共用同一组权重与时滞曲线。
const catalog = Object.fromEntries(Object.entries(prototypes).map(([layer, entries]) => [
  layer, entries.map(t => t.scenarios.map(s => Object.fromEntries(assets.map(a => [a.id, compileExposure(a, s)]))))
])) as Record<EventLayer, Record<string, CompiledExposure>[][]>

function curveProgress(curve: DigestionCurve, layer: EventLayer, n: number, tail: number): number {
  if (n < 0) return 0
  if (n >= tail) return 1
  if (curve === 'instant_gap' || curve === 'front_loaded') {
    const gap = curve === 'instant_gap' ? .58 : { company: .5, industry: .38, macro: .28 }[layer]
    return gap + (1 - gap) * n * (2 * tail + 1 - n) / (tail * (tail + 1))
  }
  if (curve === 'linear_decay') {
    return (n + 1) * (2 * tail + 2 - n) / ((tail + 1) * (tail + 2))
  }
  if (curve === 'bell_lagged') {
    const count = tail + 1
    let sum = 0, total = 0
    for (let k = 0; k < count; k++) {
      const w = Math.sin(Math.PI * (k + .5) / count)
      total += w
      if (k <= n) sum += w
    }
    return total ? sum / total : 1
  }
  // overshoot_revert：前 35% 窗口超调至 1.35×，后 65% 回补至净值 1.0×
  const peak = Math.max(1, Math.floor(tail * .35))
  if (n <= peak) return 1.35 * (n + 1) / (peak + 1)
  return 1.35 - .35 * (n - peak) / (tail - peak)
}

// 以首个可交易柱为起点（可叠加 lagDays 时滞），按消化曲线分布在滚动交易窗口。休市、跨周均不重置进度。
export function distributeShock(e: WorldEvent, category: Asset['category'], week: number,
  add: (bar: number, weight: number, before: number) => void, asset?: Asset) {
  const start = firstTradableBar(e, category)
  const perDay = activeBars(category) / DAYS_PER_WEEK
  const ordinal = (tick: number) => Math.floor(tick / BARS_PER_DAY) * perDay +
    (category === 'comm' ? tick % BARS_PER_DAY : tick % BARS_PER_SESSION)
  const compiled = asset ? catalog[e.layer]?.[e.number - 1]?.[e.variant]?.[asset.id] : undefined
  const lagDays = compiled?.lagDays ?? 0
  // P0-2：幅度 ≥ 8% 的公司事件开盘直接跳空（内股接近 10% 时直接一字板）
  const bigCompanyGap = e.layer === 'company' && compiled && Math.abs(compiled.pct) >= 8
  const curve: DigestionCurve = bigCompanyGap ? 'instant_gap' : (compiled?.curve ?? 'front_loaded')
  const first = ordinal(start) + lagDays * perDay
  // 公布当天只占用余下的活跃柱，随后至第 durationDays 个交易日收盘。
  // 单日事件若恰在最后一柱触发，余波延至下一场，避免首跳释放全部冲击。
  const available = e.durationDays * perDay - first % perDay - 1
  const tail = available || perDay
  const weekStart = week * TICKS
  for (let tick = Math.max(start, weekStart); tick < weekStart + TICKS; tick++) {
    if (!isMarketOpen(category, sessionAt(tick))) continue
    const n = ordinal(tick) - first
    if (n < 0) continue
    if (n > tail) break
    const before = curveProgress(curve, e.layer, n - 1, tail)
    const after = curveProgress(curve, e.layer, n, tail)
    add(tick - weekStart, after - before, before)
  }
}

// 带跳跃的收益过程：按无条件发生率与各情景等权概率补偿平均跳跃，不读取玩家 seed 或未来日历。
// 已实现的每次意外仍完整计价，真实违约产生的本金损失另计。
export const weeklyExpectedJump = Object.fromEntries(assets.map(a => {
  let mean = 0
  for (const layer of ['macro', 'industry', 'company'] as const) {
    const cases = catalog[layer]
    const frequency = layer === 'macro' ? 1 / 4 : 1 / 3
    cases.forEach((variants, i) => variants.forEach((moves, v) => {
      const s = prototypes[layer][i].scenarios[v]
      const principal = Object.keys(s.moves)[0] === a.id ? s.defaultLoss ?? 0 : 0
      mean += frequency * (moves[a.id].pct / 100 + principal) / (cases.length * variants.length)
    }))
  }
  return [a.id, mean]
}))

function select(layer: EventLayer, seed: number, index: number, week: number): WorldEvent {
  const pool = prototypes[layer]
  const count = pool.length
  const cycle = Math.floor(index / count)
  const deck = Array.from({ length: count }, (_, i) => i)
  const shuffle = sequence(seed ^ Math.imul(cycle + 1, 0x7feb352d))
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(shuffle.next() * (i + 1))
    ;[deck[i], deck[j]] = [deck[j], deck[i]]
  }
  const t = pool[deck[index % count]]
  const variant = (cycle + (seed >>> 0) + t.number) % t.scenarios.length
  const s = t.scenarios[variant]
  const assetId = layer === 'company' ? Object.keys(s.moves)[0] : undefined
  const issuer = assetId && assets.find(a => a.id === assetId)
  const timing = sequence(seed ^ Math.imul(index + 1, 0x9e3779b1))
  const session = sessions[Math.floor(timing.next() * sessions.length)]
  const day = Math.floor(timing.next() * DAYS_PER_WEEK)
  const offsetBar = session === '盘中' ? 1 + Math.floor(timing.next() * (BARS_PER_SESSION - 2)) :
    session === '盘后' ? BARS_PER_SESSION - 1 : 0
  const triggerTick = week * TICKS + day * BARS_PER_DAY + (issuer && issuer.category === 'global' ? BARS_PER_SESSION : 0) + offsetBar
  const [min, max] = s.durationDays ?? durationRanges[layer]
  const durationDays = min + Math.floor(timing.next() * (max - min + 1))
  const title = (issuer ? issuer.name + ' · ' : '') + s.actual
  return { layer, number: t.number, variant, title, week, assetId, session, triggerTick, durationDays,
    expectation: '此前市场预期：' + s.expected + '。实际：' + s.actual + '。',
    impact: .01, defaultLoss: s.defaultLoss }
}
// 三条独立排期流。按实际发生序号抽模板，稀疏周不会跳过案例。
function schedule(seed: number) {
  const companies = sequence(seed ^ 0xae763f1b), industries = sequence(seed ^ 0x45be12cd)
  const macro = sequence(seed ^ 0x935cd79a)
  let company = 0, industry = 0, macroWeek = 0
  return Array.from({ length: TOTAL_WEEKS }, (_, week) => {
    if (week % 4 === 0) macroWeek = week + Math.floor(macro.next() * 4)
    return {
      company: companies.next() < 1 / 3 ? company++ : -1,
      industry: industries.next() < 1 / 3 ? industry++ : -1,
      macro: week === macroWeek ? Math.floor(week / 4) : -1,
    }
  })
}
let cachedSchedule: { seed: number; weeks: ReturnType<typeof schedule> } | undefined
export function eventsAt(seed: number, week: number): WorldEvent[] {
  if (!Number.isInteger(week) || week < 0) return []
  const era = Math.floor(week / TOTAL_WEEKS)
  const localWeek = week % TOTAL_WEEKS
  const eraSeed = era === 0 ? seed : (seed ^ Math.imul(era, 0x9e3779b1)) >>> 0
  if (cachedSchedule?.seed !== eraSeed) cachedSchedule = { seed: eraSeed, weeks: schedule(eraSeed) }
  const slots = cachedSchedule.weeks[localWeek]
  const events: WorldEvent[] = []
  if (slots.macro >= 0) events.push(select('macro', eraSeed ^ 0xb176, slots.macro, week))
  if (slots.industry >= 0) events.push(select('industry', eraSeed ^ 0x32cd, slots.industry, week))
  if (slots.company >= 0) events.push(select('company', eraSeed ^ 0x8247, slots.company, week))
  return events
}
export function activeEvents(seed: number, week: number, firstWeek = 0) {
  const result: WorldEvent[] = []
  // 最晚周五盘后公布 + 最多 6 日时滞 + 20 日窗口，需回溯 6 周以防截断。
  for (let w = Math.max(firstWeek, week - 6); w <= week; w++) result.push(...eventsAt(seed, w))
  return result
}
export function isCreditShock(e: WorldEvent) {
  const s = prototypes[e.layer]?.[e.number - 1]?.scenarios[e.variant]
  if (!s) return false
  return s.moves.lowCredit !== undefined ||
    s.moves['信用债与结构融资'] !== undefined ||
    movePct(s.moves.fi7) < 0 ||
    movePct(s.moves.fi10) < 0
}
export function eventDrift(e: WorldEvent, a: Asset) {
  const entry = catalog[e.layer]?.[e.number - 1]?.[e.variant]?.[a.id]
  return entry ? e.impact * entry.pct : 0
}
export function eventLag(e: WorldEvent, a: Asset) {
  return catalog[e.layer]?.[e.number - 1]?.[e.variant]?.[a.id]?.lagDays ?? 0
}
// 未编号的旧产业邮件按当时覆盖的资产 ID 定位，保留历史调研入口。
const historicalSectors: Record<string, readonly string[]> = {
  '高息信用债与CLO': ['fi4', 'fi5', 'fi6', 'fi7', 'fi8', 'fi9', 'fi10', 'fi11', 'fi12'],
  白酒消费: ['cn1', 'cn6', 'gl4', 'gl12'],
  动力电池与光伏: ['cn2', 'cn7', 'cn9', 'gl5'],
  半导体与AI算力: ['cn5', 'cn12', 'gl1', 'gl2', 'gl3', 'gl6', 'gl7', 'gl9'],
  银行保险券商: ['cn3', 'cn10', 'cn11', 'gl10', 'gl11'],
  创新医药: ['cn4', 'gl8'],
  航运周期: ['cn8'],
}
export function applies(e: WorldEvent | LegacyEvent, a: Asset) {
  if ('number' in e) return eventDrift(e, a) !== 0
  if (e.layer === 'industry') return e.sector === a.sector || !!historicalSectors[e.sector ?? '']?.includes(a.id)
  return e.layer === 'macro' || e.assetId === a.id
}
