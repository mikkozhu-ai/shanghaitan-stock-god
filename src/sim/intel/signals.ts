import { outingRules } from '../../content/outing'
import { changeFavor, relationship } from '../relationships'
import { intelTuning } from '../../content/intelTuning'
import { npcById } from '../../content/roster'
import { BARS_PER_SESSION, calendarAt, TICKS } from '../calendar'
import { sendMail } from '../mail'
import { assetById, clock, type Game, type Signal, type SignalResult } from '../model'
import { tierArrows } from './truth'

export function nextSignalId(g: Game, prefix: string, assetId: string, sourceId = ''): string {
  const base = `${prefix}_${g.week}_${g.tick}_${assetId}${sourceId ? '_' + sourceId : ''}`
  if (!g.signals.some(s => s.id === base)) return base
  let n = 2
  while (g.signals.some(s => s.id === `${base}_${n}`)) n++
  return `${base}_${n}`
}

export function trimSignals(g: Game, time = clock(g)) {
  const active: Signal[] = []
  const expired: Signal[] = []
  for (const s of g.signals) {
    if (s.until > time && s.result === undefined) active.push(s)
    else expired.push(s)
  }
  const excess = active.length - intelTuning.maxActiveSignals
  // 已据此开仓的情报必须保留到复盘，包括到期前已平仓的交易。
  const keptActive = excess <= 0 ? active : active.filter((s, index) =>
    index >= excess || s.source === 'field' || s.source === 'calendar' || s.attributedProfit !== undefined ||
    g.positions[s.assetId]?.signalId === s.id || g.homes[s.assetId]?.signalId === s.id)
  const keptExpired = expired.length > intelTuning.maxExpiredSignals
    ? expired.slice(expired.length - intelTuning.maxExpiredSignals)
    : expired
  g.signals = [...keptExpired, ...keptActive]
}

export function addSignal(g: Game, input: Omit<Signal, 'id' | 'startPrice' | 'actualPath'> & { id?: string }): Signal {
  const price = g.quotes[input.assetId]?.price ?? 0
  const sig: Signal = {
    ...input,
    id: input.id ?? nextSignalId(g, input.source[0], input.assetId, input.sourceId ?? ''),
    startPrice: price,
    actualPath: price > 0 ? [price] : [],
  }
  const p = g.positions[sig.assetId]
  const h = g.homes[sig.assetId]
  if (sig.direction === 1 && (p?.side === 'long' || h)) {
    sig.trackedSide = 'long'
    sig.trackedQty = p ? p.qty : 1
    sig.trackedEntry = price
  } else if (sig.direction === -1 && p?.side === 'short') {
    sig.trackedSide = 'short'
    sig.trackedQty = p.qty
    sig.trackedEntry = price
  }
  g.signals.push(sig)
  trimSignals(g, clock(g))
  return sig
}

export function activeSignalsFor(g: Game, assetId: string, time = clock(g)): Signal[] {
  return g.signals.filter(s => s.assetId === assetId && s.until > time && s.result === undefined)
}

export function signalDateLabel(tick: number): string {
  const week = Math.floor(tick / TICKS)
  const bar = tick % TICKS
  const full = calendarAt(week, bar)
  const parts = full.split('.')
  return parts.length === 3 ? `${parts[1]}.${parts[2]}` : full
}

function reviewDateZh(tick: number): string {
  const week = Math.floor(tick / TICKS)
  const bar = tick % TICKS
  const full = calendarAt(week, bar)
  const parts = full.split('.')
  if (parts.length !== 3) return full
  return `${Number(parts[1])} 月 ${Number(parts[2])} 日`
}

function judgeDirection(direction: 1 | -1 | 0, actual: number): SignalResult {
  if (Math.abs(actual) < intelTuning.flatThreshold) return 'flat'
  if (direction === 0) return 'flat'
  if ((actual > 0 && direction === 1) || (actual < 0 && direction === -1)) return 'hit'
  return 'miss'
}

export function settleSignals(g: Game, time: number) {
  let changed = false
  for (const s of g.signals) {
    if (s.result !== undefined) continue
    const q = g.quotes[s.assetId]
    if (!q) continue
    // 记录样本走势（每场采样一次，供情报簿详情小图使用）
    if (time % BARS_PER_SESSION === 0 && s.actualPath && s.actualPath.length < 24) {
      if (s.actualPath[s.actualPath.length - 1] !== q.price) s.actualPath.push(q.price)
    }
    // 追踪期间是否按情报方向持仓
    if (time < s.until && s.direction !== 0 && !s.trackedSide) {
      const p = g.positions[s.assetId]
      const h = g.homes[s.assetId]
      if (s.direction === 1 && (p?.side === 'long' || h)) {
        s.trackedSide = 'long'
        s.trackedQty = p ? p.qty : 1
        s.trackedEntry = q.price
      } else if (s.direction === -1 && p?.side === 'short') {
        s.trackedSide = 'short'
        s.trackedQty = p.qty
        s.trackedEntry = q.price
      }
    }
    if (time < s.until) continue
    changed = true
    const startPrice = s.startPrice && s.startPrice > 0 ? s.startPrice : q.price
    const actual = startPrice > 0 ? (q.price - startPrice) / startPrice : 0
    s.actualReturn = actual
    if (s.actualPath && s.actualPath[s.actualPath.length - 1] !== q.price) s.actualPath.push(q.price)
    if (s.trackedSide && s.trackedQty && s.trackedEntry) {
      const diff = s.trackedSide === 'long' ? q.price - s.trackedEntry : s.trackedEntry - q.price
      s.playerPnl = Math.round(diff * s.trackedQty)
    }

    if (s.source === 'field') {
      s.result = s.reading === outingRules.readingCuts.filter(c => actual >= c).length ? 'hit' : 'miss'
      continue
    }
    if (s.source === 'calendar' || s.source === 'news' || s.source === 'report') {
      s.result = 'hit'
      continue
    }
    if (s.source === 'card') {
      s.result = 'hit'
      continue
    }
    // source === 'npc'
    if (s.calm) {
      s.result = 'hit'
      continue
    }
    const result = judgeDirection(s.direction, actual)
    s.result = result
    const npcId = s.sourceId
    if (npcId && npcById[npcId]) {
      const rec = g.npcRecord[npcId] ?? (g.npcRecord[npcId] = { hit: 0, total: 0 })
      if (result === 'hit') {
        rec.hit++
        rec.total++
        const p = g.positions[s.assetId]
        const h = g.homes[s.assetId]
        const homeProfit = h?.signalId === s.id ? q.price - h.basis - (h.openingFees ?? 0) : 0
        const openProfit = p?.signalId === s.id ? (q.price - p.entry) * p.qty * s.direction - p.openingFees : homeProfit
        const month = Math.floor(g.week / 4)
        if (g.contacts[npcId] && (s.attributedProfit ?? 0) + openProfit > 0 && relationship(g, npcId).signalMonth !== month) {
          changeFavor(g, npcId, 1)
          relationship(g, npcId).signalMonth = month
        }
      } else if (result === 'miss') {
        rec.total++
      }
      const npc = npcById[npcId]
      const asset = assetById[s.assetId]
      const confPct = Math.round(s.confidence * 100)
      const sign = actual >= 0 ? '+' : '−'
      const actualPct = sign + (Math.abs(actual) * 100).toFixed(1) + '%'
      const verdict = result === 'hit' ? '✓ 说中了' : result === 'flat' ? '◆ 持平（不计入命中率）' : '✗ 说错了'
      const lines = [
        `${reviewDateZh(s.from)}他说：${asset?.name ?? s.assetId} ${s.timingLabel ?? '期内'} ${tierArrows(s.direction, s.strength)}（可信度 ${confPct}%）`,
        `实际：${actualPct}  ${verdict}`,
      ]
      if (s.playerPnl !== undefined && s.trackedSide) {
        const dirWord = s.trackedSide === 'long' ? '做多' : '做空'
        const absPnl = Math.abs(s.playerPnl).toLocaleString('zh-CN')
        lines.push(`你据此${dirWord}，${s.playerPnl >= 0 ? '获利' : '亏损'} ¥${absPnl}`)
      }
      sendMail(g, {
        category: 'npc',
        npcId,
        reviewNpcId: npcId,
        signalId: s.id,
        assetId: s.assetId,
        title: `${npc.name} · 复盘`,
        body: lines.join('\n'),
      })
    }
  }
  if (changed) trimSignals(g, time)
}
