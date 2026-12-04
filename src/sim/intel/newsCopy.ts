import { assets, type Asset } from '../../content/assets'
import { prototypes } from '../../content/worldEvents'
import { BARS_PER_DAY, TICKS } from '../calendar'
import { assetById, clock, type Game } from '../model'
import { distributeShock, eventDrift, type WorldEvent } from '../worldEvents'
import { addSignal } from './signals'
import { nonZeroStrength, tierArrows } from './truth'

export interface NewsImpactItem {
  label: string
  assetId?: string
  direction: 1 | -1
  strength: 1 | 2 | 3
  arrows: string
}

export interface ShockSchedule {
  firstTick: number
  endTick: number
  steps: { tick: number; cumRatio: number }[]
}

const scheduleCache = new Map<string, ShockSchedule>()

function cacheKey(e: WorldEvent, assetId: string) {
  return `${e.layer}:${e.number}:${e.variant}:${e.week}:${e.triggerTick}:${e.durationDays}:${assetId}`
}

export function eventShockSchedule(e: WorldEvent, a: Asset): ShockSchedule {
  const key = cacheKey(e, a.id)
  const hit = scheduleCache.get(key)
  if (hit) return hit
  const raw: { tick: number; absWeight: number }[] = []
  let totalAbs = 0
  for (let w = e.week; w <= e.week + 6; w++) {
    distributeShock(e, a.category, w, (bar, weight) => {
      const abs = Math.abs(weight)
      if (abs <= 0) return
      totalAbs += abs
      raw.push({ tick: w * TICKS + bar, absWeight: abs })
    }, a)
  }
  let acc = 0
  const steps = raw.map(r => {
    acc += r.absWeight
    return { tick: r.tick, cumRatio: totalAbs > 0 ? acc / totalAbs : 1 }
  })
  const firstTick = steps[0]?.tick ?? e.triggerTick
  const endTick = steps.length ? steps[steps.length - 1].tick + 1 : e.triggerTick + 1
  const out: ShockSchedule = { firstTick, endTick, steps }
  if (scheduleCache.size > 400) scheduleCache.clear()
  scheduleCache.set(key, out)
  return out
}

export function eventProgress(e: WorldEvent, a: Asset, time: number) {
  const sched = eventShockSchedule(e, a)
  if (!sched.steps.length || time >= sched.endTick) {
    return { progress: 1, remainingDays: 0, endTick: sched.endTick, finished: true }
  }
  if (time <= sched.firstTick) {
    const remainingDays = Math.max(1, Math.ceil((sched.endTick - Math.max(time, e.triggerTick)) / BARS_PER_DAY))
    return { progress: 0, remainingDays, endTick: sched.endTick, finished: false }
  }
  let released = 0
  for (const st of sched.steps) {
    if (st.tick < time) released = st.cumRatio
    else break
  }
  const progress = Math.min(1, Math.max(0, released))
  const remainingDays = Math.max(1, Math.ceil((sched.endTick - time) / BARS_PER_DAY))
  return { progress, remainingDays, endTick: sched.endTick, finished: false }
}

function affectedAssets(e: WorldEvent): { asset: Asset; drift: number }[] {
  const list: { asset: Asset; drift: number }[] = []
  for (const a of assets) {
    const drift = eventDrift(e, a)
    if (drift !== 0) list.push({ asset: a, drift })
  }
  list.sort((x, y) => {
    if (e.assetId && x.asset.id === e.assetId) return -1
    if (e.assetId && y.asset.id === e.assetId) return 1
    return Math.abs(y.drift) - Math.abs(x.drift)
  })
  return list
}

export function eventDigestion(e: WorldEvent, time: number) {
  const list = affectedAssets(e)
  if (!list.length) {
    const fallbackEnd = e.triggerTick + e.durationDays * BARS_PER_DAY
    const finished = time >= fallbackEnd
    return {
      progress: finished ? 1 : Math.max(0, Math.min(1, (time - e.triggerTick) / Math.max(1, fallbackEnd - e.triggerTick))),
      remainingDays: finished ? 0 : Math.max(1, Math.ceil((fallbackEnd - time) / BARS_PER_DAY)),
      endTick: fallbackEnd,
      finished,
    }
  }
  let weightedSum = 0
  let weightTotal = 0
  let maxEndTick = 0
  for (const item of list) {
    const p = eventProgress(e, item.asset, time)
    const w = Math.abs(item.drift)
    weightedSum += p.progress * w
    weightTotal += w
    if (p.endTick > maxEndTick) maxEndTick = p.endTick
  }
  if (time >= maxEndTick) {
    return { progress: 1, remainingDays: 0, endTick: maxEndTick, finished: true }
  }
  const progress = weightTotal > 0 ? Math.min(1, Math.max(0, weightedSum / weightTotal)) : 1
  const remainingDays = Math.max(1, Math.ceil((maxEndTick - time) / BARS_PER_DAY))
  return { progress, remainingDays, endTick: maxEndTick, finished: false }
}

const macroBuckets: readonly { label: string; match: (a: Asset) => boolean; leadAsset: string }[] = [
  { label: '内股', match: a => a.category === 'cn', leadAsset: 'cn10' },
  { label: '外股', match: a => a.category === 'global', leadAsset: 'gl1' },
  { label: '国债', match: a => a.sector === '主权国债', leadAsset: 'fi2' },
  { label: '信用债', match: a => a.category === 'fi' && a.sector !== '主权国债' && a.sector !== '银行存单', leadAsset: 'fi7' },
  { label: '黄金', match: a => a.id === 'cm1', leadAsset: 'cm1' },
  { label: '原油', match: a => a.id === 'cm2', leadAsset: 'cm2' },
  { label: '铜', match: a => a.id === 'cm3', leadAsset: 'cm3' },
  { label: '比特币', match: a => a.id === 'cm4', leadAsset: 'cm4' },
  { label: '藏品/房产', match: a => a.category === 'alt', leadAsset: 'al1' },
]

export function newsImpacts(e: WorldEvent): NewsImpactItem[] {
  if (e.layer === 'macro') {
    const rows: { label: string; assetId: string; avg: number }[] = []
    for (const b of macroBuckets) {
      const members = assets.filter(b.match)
      if (!members.length) continue
      const sum = members.reduce((s, a) => s + eventDrift(e, a), 0)
      const avg = sum / members.length
      if (Math.abs(avg) < 0.0005) continue
      const lead = members.reduce((best, cur) => Math.abs(eventDrift(e, cur)) > Math.abs(eventDrift(e, best)) ? cur : best, members[0])
      rows.push({ label: b.label, assetId: lead.id, avg })
    }
    rows.sort((x, y) => Math.abs(y.avg) - Math.abs(x.avg))
    return rows.slice(0, 5).map(r => {
      const dir: 1 | -1 = r.avg > 0 ? 1 : -1
      const str = nonZeroStrength(r.avg)
      return { label: r.label, assetId: r.assetId, direction: dir, strength: str, arrows: tierArrows(dir, str) }
    })
  }
  return affectedAssets(e).slice(0, 5).map(({ asset, drift }) => {
    const dir: 1 | -1 = drift > 0 ? 1 : -1
    const str = nonZeroStrength(drift)
    return { label: asset.name, assetId: asset.id, direction: dir, strength: str, arrows: tierArrows(dir, str) }
  })
}

export function formatDigestionBar(progress: number, remainingDays: number, finished: boolean): string {
  if (finished || progress >= 1) return '已充分反映'
  const filled = Math.max(0, Math.min(10, Math.round(progress * 10)))
  const bar = '▮'.repeat(filled) + '▯'.repeat(10 - filled)
  const tenths = Math.max(1, Math.min(9, Math.round(progress * 10)))
  const prefix = progress < 0.05 ? '刚刚公布' : `已反映约 ${tenths} 成`
  return `${prefix} ${bar} 余波约 ${remainingDays} 个交易日`
}

export interface NewsStructuredBody {
  expected: string
  actual: string
  transmission: string
  impacts: NewsImpactItem[]
  digestionText: string
  progress: number
  remainingDays: number
  finished: boolean
  primaryAssetId?: string
}

export function newsParts(e: WorldEvent, time: number): NewsStructuredBody {
  const s = prototypes[e.layer]?.[e.number - 1]?.scenarios[e.variant]
  const impacts = newsImpacts(e)
  const dig = eventDigestion(e, time)
  const primaryAssetId = e.assetId ?? affectedAssets(e)[0]?.asset.id
  return {
    expected: s?.expected ?? e.expectation,
    actual: s?.actual ?? e.title,
    transmission: s?.transmission ?? '',
    impacts,
    digestionText: formatDigestionBar(dig.progress, dig.remainingDays, dig.finished),
    progress: dig.progress,
    remainingDays: dig.remainingDays,
    finished: dig.finished,
    primaryAssetId,
  }
}

/** §2.1 新闻 4 段正文（不含任何精确百分比） */
export function formatNewsBody(e: WorldEvent, time: number): string {
  const p = newsParts(e, time)
  const impactLine = p.impacts.map(item => `${item.label} ${item.arrows}`).join('   ') || '全市场观望'
  const lines = [
    `预期  ${p.expected} → 实际  ${p.actual}`,
    p.transmission ? `传导  ${p.transmission}` : '',
    `影响  ${impactLine}`,
    `节奏  ${p.digestionText}`,
  ].filter(Boolean)
  return lines.join('\n')
}

/** §2.2 新闻送达时为主要受影响标的生成 source: 'news' 的 Signal */
export function createNewsSignals(g: Game, e: WorldEvent, mailId: string) {
  const now = clock(g)
  const list = affectedAssets(e)
  const limit = e.layer === 'macro' ? 8 : 6
  const targets = list.slice(0, limit)
  for (const { asset, drift } of targets) {
    const dir: 1 | -1 = drift > 0 ? 1 : -1
    const str = nonZeroStrength(drift)
    const prog = eventProgress(e, asset, now)
    if (prog.endTick <= now) continue
    addSignal(g, {
      source: 'news',
      sourceId: mailId,
      mailId,
      assetId: asset.id,
      direction: dir,
      strength: str,
      confidence: 1,
      from: now,
      until: prog.endTick,
      truth: dir,
      quote: e.title,
      timingLabel: `余波 ${prog.remainingDays} 日`,
    })
  }
}

export function primaryAssetOfEvent(e: WorldEvent): string | undefined {
  if (e.assetId && assetById[e.assetId]) return e.assetId
  return affectedAssets(e)[0]?.asset.id
}
