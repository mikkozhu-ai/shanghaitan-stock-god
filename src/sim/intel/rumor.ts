import { beatOf, macroBeatNpcs } from '../../content/beats'
import { intelTuning, type IntelTopic } from '../../content/intelTuning'
import { npcById, type NpcTier } from '../../content/roster'
import {
  calmRumorLines,
  confidenceBand,
  confidenceOpeners,
  pickByHash,
  strengthAdjectives,
  timingPhrases,
} from '../../content/rumorLines'
import { BARS_PER_DAY, calendarAt, DAYS_PER_WEEK, TICKS } from '../calendar'
import { sendMail } from '../mail'
import { assetById, clock, type Game, type Signal } from '../model'
import { sequence } from '../rng'
import type { WorldEvent } from '../worldEvents'
import { addSignal } from './signals'
import {
  creditRisk,
  exactReturn,
  fundamental,
  nonZeroStrength,
  regimeAt,
  regimeWindFor,
  tierArrows,
  upcomingEvents,
} from './truth'

/** §3.3 准确率公式 = 品级基础 + 亲密度加成 + 话题修正，上限 98% */
export function accuracyFor(tier: NpcTier, intimacy: number, topic: IntelTopic): number {
  const base = intelTuning.tierBaseAccuracy[tier]
  const bonus = Math.max(0, intimacy) * intelTuning.intimacyBonusPerLevel
  const mod = intelTuning.topicAccuracyMod[topic]
  return Math.min(intelTuning.maxAccuracy, +(base + bonus + mod).toFixed(4))
}

/** §3.3 确定性哈希：相同 seed / npcId / week / topic / assetId 永远产出完全一致的结果（防读档刷） */
export function rumorHash(seed: number, npcId: string, week: number, topic: string, assetId: string): number {
  let h = ((seed >>> 0) ^ Math.imul((week + 1) >>> 0, 0x9e3779b1)) >>> 0
  const key = `${npcId}|${topic}|${assetId}`
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  h ^= h >>> 16
  h = Math.imul(h, 0x85ebca6b) >>> 0
  h ^= h >>> 13
  h = Math.imul(h, 0xc2b2ae35) >>> 0
  h ^= h >>> 16
  return h >>> 0
}

export interface FilteredRumor {
  direction: 1 | -1 | 0
  strength: 1 | 2 | 3
  confidence: number
  accurate: boolean
  lineRoll: number
}

/** 根据真相、品级、亲密度、话题和哈希施加“说错方向 + 档位误差”滤镜 */
export function applyRumorFilter(
  truthDir: 1 | -1 | 0,
  truthStrength: 1 | 2 | 3,
  tier: NpcTier,
  intimacy: number,
  topic: IntelTopic,
  hash: number,
): FilteredRumor {
  const confidence = accuracyFor(tier, intimacy, topic)
  const rng = sequence(hash)
  const accurate = rng.next() < confidence
  let direction: 1 | -1 | 0 = truthDir
  if (!accurate) {
    if (truthDir === 0) direction = rng.next() < 0.5 ? 1 : -1
    else direction = (truthDir === 1 ? -1 : 1)
  }
  let strength: 1 | 2 | 3 = truthStrength
  if (intelTuning.strengthErrorTiers.includes(tier) && rng.next() < intelTuning.strengthErrorProb) {
    const delta = rng.next() < 0.5 ? -1 : 1
    const shifted = strength + delta
    if (shifted >= 1 && shifted <= 3) strength = shifted as 1 | 2 | 3
    else strength = (strength - delta) as 1 | 2 | 3
  }
  const lineRoll = Math.floor(rng.next() * 1e6)
  return { direction, strength, confidence, accurate, lineRoll }
}

function timingLabelForEvent(now: number, triggerTick: number): string {
  const curWeek = Math.floor(now / TICKS)
  const evtWeek = Math.floor(triggerTick / TICKS)
  const day = Math.floor((triggerTick % TICKS) / BARS_PER_DAY)
  const earlyHalf = day < Math.ceil(DAYS_PER_WEEK / 2)
  if (evtWeek <= curWeek) return earlyHalf ? timingPhrases.thisWeekEarly : timingPhrases.thisWeekLate
  return earlyHalf ? timingPhrases.nextWeekEarly : timingPhrases.nextWeekLate
}

export function playerBeatHoldings(g: Game, npcId: string): string[] {
  return beatOf(npcId).filter(id => Boolean(g.positions[id] || g.homes[id]))
}

export function generateNpcSignal(
  g: Game,
  npcId: string,
  topic: IntelTopic,
  requestedAssetId?: string,
): { signal: Signal; quote: string } {
  const npc = npcById[npcId]
  const beat = beatOf(npcId)
  const intimacy = g.contacts[npcId] ?? 1
  const now = clock(g)
  const weeks = intelTuning.topicWindows[topic]
  const until = now + weeks * TICKS

  if (topic === 'rumor') {
    const hits = upcomingEvents(g, beat, weeks)
    if (!hits.length) {
      const targetId = beat[0]
      const h = rumorHash(g.seed, npcId, g.week, topic, targetId)
      const quote = pickByHash(calmRumorLines, h)
      const signal = addSignal(g, {
        source: 'npc',
        sourceId: npcId,
        topic,
        assetId: targetId,
        direction: 0,
        strength: 1,
        confidence: 1,
        from: now,
        until,
        truth: 0,
        quote,
        timingLabel: '未来两周',
        calm: true,
      })
      return { signal, quote }
    }
    const top = hits[0]
    const h = rumorHash(g.seed, npcId, g.week, topic, top.assetId)
    const filtered = applyRumorFilter(top.direction, top.strength, npc.tier, intimacy, topic, h)
    const opener = pickByHash(confidenceOpeners[confidenceBand(filtered.confidence)], filtered.lineRoll)
    const when = timingLabelForEvent(now, top.triggerTick)
    const assetName = assetById[top.assetId].name
    const tone = filtered.direction > 0 ? '好消息' : '坏消息'
    const weight = filtered.strength === 3 ? '，动静不会小' : filtered.strength === 2 ? '，影响挺明显' : '，小有波澜'
    const quote = `${opener}${when}，${assetName}那边可能有${tone}${weight}。`
    const digestDays = top.event.layer === 'company' && Math.abs(top.drift) >= 0.08 ? 1 : Math.min(2, top.event.durationDays)
    const eventEnd = Math.max(
      now + BARS_PER_DAY,
      Math.min(until, top.triggerTick + digestDays * BARS_PER_DAY),
    )
    const signal = addSignal(g, {
      source: 'npc',
      sourceId: npcId,
      topic,
      assetId: top.assetId,
      direction: filtered.direction,
      strength: filtered.strength,
      confidence: filtered.confidence,
      from: now,
      until: eventEnd,
      truth: top.direction,
      quote,
      timingLabel: when,
    })
    return { signal, quote }
  }

  if (topic === 'risk') {
    const held = playerBeatHoldings(g, npcId)
    const assetId = requestedAssetId && held.includes(requestedAssetId) ? requestedAssetId : (held[0] ?? beat[0])
    const asset = assetById[assetId]
    const h = rumorHash(g.seed, npcId, g.week, topic, assetId)
    const credit = creditRisk(g, assetId, weeks)
    const exact = exactReturn(g, assetId, weeks)
    const pos = g.positions[assetId]
    const wind = regimeWindFor(g, assetId, g.week)
    const adverse = pos?.side === 'short' ? exact.maxAdverseShort : exact.maxDrawdown
    const drawdownBand: '低' | '中' | '高' = adverse >= 0.08 ? '高' : adverse >= 0.03 ? '中' : '低'
    const truthDir: 1 | -1 | 0 = credit.hasDefault
      ? -1
      : Math.abs(exact.totalReturn) < intelTuning.flatThreshold
        ? 0
        : exact.totalReturn > 0
          ? 1
          : -1
    const truthStr = credit.hasDefault ? 3 : nonZeroStrength(exact.totalReturn)
    const filtered = applyRumorFilter(truthDir, truthStr, npc.tier, intimacy, topic, h)
    const opener = pickByHash(confidenceOpeners[confidenceBand(filtered.confidence)], filtered.lineRoll)
    const creditNote = credit.hasDefault
      ? `未来四周要当心兑付风险，可能出现减记。`
      : asset.coupon
        ? `四周内暂未听说违约或减记风声。`
        : ''
    const windNote = `当前${regimeAt(g, g.week).regime.name}对这只标的偏${wind}，四周回撤风险${drawdownBand}。`
    const dirNote = filtered.direction === 0
      ? `整体走势大概率窄幅震荡。`
      : `方向上我看着${filtered.direction > 0 ? strengthAdjectives[filtered.strength].up : strengthAdjectives[filtered.strength].down}。`
    const quote = `${opener}你手里那笔${asset.name}，${creditNote}${windNote}${dirNote}`
    const signal = addSignal(g, {
      source: 'npc',
      sourceId: npcId,
      topic,
      assetId,
      direction: filtered.direction,
      strength: filtered.strength,
      confidence: filtered.confidence,
      from: now,
      until,
      truth: truthDir,
      quote,
      timingLabel: '4周内',
      creditWarning: credit.hasDefault ? '减记/违约预警' : undefined,
      drawdownBand,
      regimeWind: wind,
    })
    return { signal, quote }
  }

  // topic === 'fundamental'
  const assetId = requestedAssetId && beat.includes(requestedAssetId) ? requestedAssetId : beat[0]
  const asset = assetById[assetId]
  const h = rumorHash(g.seed, npcId, g.week, topic, assetId)
  const truth = fundamental(g, assetId, weeks)
  const filtered = applyRumorFilter(truth.direction, truth.strength, npc.tier, intimacy, topic, h)
  const opener = pickByHash(confidenceOpeners[confidenceBand(filtered.confidence)], filtered.lineRoll)
  const macroAdd = macroBeatNpcs.has(npcId) ? `（当前处于${regimeAt(g, g.week).regime.name}）` : ''
  const body = filtered.direction === 0
    ? `${asset.name}未来三个月基本面大体走平，看不出明显单边趋势${macroAdd}。`
    : `${asset.name}未来三个月基本面${filtered.direction > 0 ? strengthAdjectives[filtered.strength].up : strengthAdjectives[filtered.strength].down}${macroAdd}。`
  const quote = `${opener}${body}`
  const signal = addSignal(g, {
    source: 'npc',
    sourceId: npcId,
    topic,
    assetId,
    direction: filtered.direction,
    strength: filtered.strength,
    confidence: filtered.confidence,
    from: now,
    until,
    truth: truth.direction,
    quote,
    timingLabel: '3个月',
  })
  return { signal, quote }
}

/** §3.6 Lv.5（托付）人物在圈内事件公布前主动来信（标题不剧透事件结果） */
export function deliverProactiveEventRumor(
  g: Game,
  npcId: string,
  event: WorldEvent,
  assetId: string,
  drift: number,
) {
  const npc = npcById[npcId]
  const intimacy = g.contacts[npcId] ?? 5
  const now = clock(g)
  const truthDir: 1 | -1 = drift > 0 ? 1 : -1
  const truthStr = nonZeroStrength(drift)
  const h = rumorHash(g.seed, npcId, event.week, 'proactive_' + event.layer, assetId)
  const filtered = applyRumorFilter(truthDir, truthStr, npc.tier, intimacy, 'rumor', h)
  const opener = pickByHash(confidenceOpeners[confidenceBand(filtered.confidence)], filtered.lineRoll)
  const when = timingLabelForEvent(now, event.triggerTick)
  const assetName = assetById[assetId].name
  const tone = filtered.direction > 0 ? '好消息' : '坏消息'
  const quote = `${opener}${when}，${assetName}那边可能有${tone}，留意盘面动静。`
  const until = now + intelTuning.topicWindows.rumor * TICKS
  const sig = addSignal(g, {
    source: 'npc',
    sourceId: npcId,
    topic: 'rumor',
    assetId,
    direction: filtered.direction,
    strength: filtered.strength,
    confidence: filtered.confidence,
    from: now,
    until,
    truth: truthDir,
    quote,
    timingLabel: when,
    proactive: true,
  })
  const date = calendarAt(g.week, g.tick)
  const confPct = Math.round(filtered.confidence * 100)
  const mail = sendMail(g, {
    category: 'npc',
    npcId,
    assetId,
    signalId: sig.id,
    postedAt: `${date} · 主动来信`,
    title: `${npc.name} · 圈内风声`,
    body: `${quote}\n标的：${assetName}  ${tierArrows(filtered.direction, filtered.strength)}（可信度 ${confPct}%）`,
  })
  sig.mailId = mail.id
  return sig
}

/** §3.6 prepareWeek 固定人物被动预报，统一走主动来信 + Signal 格式 */
export function deliverPassiveRumor(g: Game, npcId: string, assetId: string) {
  const npc = npcById[npcId]
  const beat = beatOf(npcId)
  const safeAssetId = beat.includes(assetId) ? assetId : beat[0]
  if (!safeAssetId) return
  const intimacy = g.contacts[npcId] ?? 1
  const now = clock(g)
  const weeks = intelTuning.topicWindows.rumor
  const exact = exactReturn(g, safeAssetId, weeks)
  const truthDir: 1 | -1 | 0 = Math.abs(exact.totalReturn) < intelTuning.flatThreshold
    ? 0
    : exact.totalReturn > 0
      ? 1
      : -1
  const truthStr = nonZeroStrength(exact.totalReturn)
  const h = rumorHash(g.seed, npcId, g.week, 'passive', safeAssetId)
  const filtered = applyRumorFilter(truthDir, truthStr, npc.tier, intimacy, 'rumor', h)
  const opener = pickByHash(confidenceOpeners[confidenceBand(filtered.confidence)], filtered.lineRoll)
  const assetName = assetById[safeAssetId].name
  const moveDesc = filtered.direction === 0
    ? `${assetName}未来两周大体走平。`
    : `${assetName}未来两周${filtered.direction > 0 ? strengthAdjectives[filtered.strength].up : strengthAdjectives[filtered.strength].down}。`
  const quote = `${opener}${moveDesc}`
  const sig = addSignal(g, {
    source: 'npc',
    sourceId: npcId,
    topic: 'rumor',
    assetId: safeAssetId,
    direction: filtered.direction,
    strength: filtered.strength,
    confidence: filtered.confidence,
    from: now,
    until: now + weeks * TICKS,
    truth: truthDir,
    quote,
    timingLabel: '两周内',
    proactive: true,
  })
  const confPct = Math.round(filtered.confidence * 100)
  const mail = sendMail(g, {
    category: 'npc',
    npcId,
    assetId: safeAssetId,
    signalId: sig.id,
    postedAt: `${calendarAt(g.week, g.tick)} · 主动来信`,
    title: `${npc.name} · 圈内风声`,
    body: `${quote}\n标的：${assetName}  ${tierArrows(filtered.direction, filtered.strength)}（可信度 ${confPct}%）`,
  })
  sig.mailId = mail.id
  return sig
}
