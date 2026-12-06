import { passiveAmount } from './model'
import { assets, type Asset } from '../content/assets'
import { regimes } from '../content/macro'
import { hasPassive, assetById, clock, TICKS, type Game, type Quote, type Clue } from './model'
import { ensureMacroForWeek, periodAt, TOTAL_WEEKS } from './macro'
import { sequence } from './rng'
import { factorSteps } from './returnFactors'
import { distributeShock, firstTradableBar, isCreditShock, eventDrift, activeEvents, type WorldEvent } from './worldEvents'

import { HISTORY_LIMIT, activeBars, DAYS_PER_WEEK, isMarketOpen, sessionAt, BARS_PER_DAY, BARS_PER_SESSION } from './calendar'

export const clampPrice = (p: number) => Math.max(.01, Math.min(1e12, p))
export function dailyLimitFor(a: Asset): number | null {
  if (a.category !== 'cn') return null
  return a.code.startsWith('688') ? 0.20 : 0.10
}
export function recordPrice(q: Quote, price: number, newBar = true) {
  q.price = clampPrice(price)
  if (!newBar) {
    q.history[q.history.length - 1] = q.price
    return
  }
  if (q.history.length >= HISTORY_LIMIT) q.history.shift()
  q.history.push(q.price)
}
const index = Object.fromEntries(assets.map((a, i) => [a.id, i + 1]))
export function weekPlan(g: Game, a: Asset, week: number, price: number, events: WorldEvent[] = activeEvents(g.seed, week, g.factorStartWeek)) {
  const regime = regimes[periodAt(g.script, week).regime]
  const rng = sequence(g.seed ^ Math.imul(week + 1, 0x85ebca6b) ^ Math.imul(index[a.id], 0x9e3779b1))
  const risk = a.risk ?? 0
  const defaultLoss = rng.next() < risk * regime.stress ? .10 + rng.next() * .27 : 0
  const count = activeBars(a.category)
  const creditSpread = -risk * regime.stress * .18 / count
  const steps = factorSteps(g.seed, a, week, price, regime, creditSpread)
  const creditShocks: Record<number, number> = {}
  const eventLosses: Record<number, number> = {}
  for (const e of events) {
    let d = eventDrift(e, a)
    if (d < 0 && hasPassive(g, 'legalCover') && e.title.includes('监管')) d *= 1 - passiveAmount(g, 'legalCover')
    if (d > 0 && hasPassive(g, 'auction') && e.title.includes('拍卖') && ['高端画作', '绝版卡牌'].includes(a.sector)) d *= 1 + passiveAmount(g, 'auction', 'auctionRise')
    if (!d) continue
    const credit = risk && d < 0 && (e.layer !== 'macro' || isCreditShock(e))
    distributeShock(e, a.category, week, (bar, weight, before) => {
      // 预算以公告前价格为基准，逐柱相乘后单一事件的净冲击恰为 d。
      const move = d * weight / (1 + d * before)
      const increment = (1 + steps[bar]) * move
      steps[bar] += increment
      if (credit) creditShocks[bar] = (creditShocks[bar] ?? 0) + increment
      else if (risk) creditShocks[bar] = (creditShocks[bar] ?? 0) + (creditSpread + (creditShocks[bar] ?? 0)) * move
    }, a)
    const bar = firstTradableBar(e, a.category) - week * TICKS
    if (risk && e.defaultLoss && e.assetId === a.id && bar >= 0 && bar < TICKS) eventLosses[bar] = e.defaultLoss
  }
  // 公告总跌幅已含本金减记。先加回单列的本金，tickPrice 扣一次并供包销/救助结算。
  for (const [key, loss] of Object.entries(eventLosses)) {
    const bar = Number(key)
    steps[bar] += loss
    creditShocks[bar] = (creditShocks[bar] ?? 0) + loss
  }
  return { steps, defaultLoss, eventLosses, creditSpread: creditSpread || 0, creditShocks }
}
export function spreadAt(plan: Pick<Quote, 'creditSpread' | 'creditShocks'>, bar: number) {
  return plan.creditSpread + (plan.creditShocks?.[bar] ?? 0)
}
function weeklyDefaultBar(category: Asset['category']) {
  return TICKS - (isMarketOpen(category, 'night') ? 1 : BARS_PER_SESSION + 1)
}
export function hasPendingDefault(q: Quote, category: Asset['category'], nextBar: number) {
  return (q.defaultLoss > 0 && nextBar <= weeklyDefaultBar(category)) ||
    Object.keys(q.eventLosses ?? {}).some(bar => Number(bar) >= nextBar)
}

export function tickPrice(
  g: Game,
  asset: Asset,
  time: number,
  price: number,
  open: number,
  plan: Pick<Quote, 'steps' | 'defaultLoss' | 'eventLosses' | 'creditSpread' | 'creditShocks'>,
  dayOpen?: number,
  carryShock = 0,
): { price: number; loss: number; limitState: 'up' | 'down' | null; carryShock: number } {
  if (!isMarketOpen(asset.category, sessionAt(time))) {
    return { price, loss: 0, limitState: null, carryShock }
  }
  const bar = time % TICKS
  const step = plan.steps[bar]
  const weeklyLoss = plan.defaultLoss && bar === weeklyDefaultBar(asset.category) ? plan.defaultLoss : 0
  const loss = Math.max(weeklyLoss, plan.eventLosses?.[bar] ?? 0)

  let end: number
  let creditLoss = loss
  const isDayStart = bar % BARS_PER_DAY === 0
  let forcedLimitDir: 1 | -1 | 0 = 0
  if (!g.effects.length) {
    end = price * (1 + step - loss)
  } else {
    const effects = g.effects.filter(e => e.assetId === asset.id && e.start <= time && e.until > time)
    const insured = effects.some(e => e.id === 'creditLine')
    creditLoss = insured ? 0 : loss
    end = price * (1 + step - creditLoss - (insured ? spreadAt(plan, bar) : 0))
    for (const e of effects) {
      if (e.id === 'limitBoard' || e.id === 'rally') {
        forcedLimitDir = (e.direction ?? Math.sign(e.rate)) >= 0 ? 1 : -1
      } else {
        end *= 1 + e.rate
      }
    }
    if (effects.some(e => e.id === 'floor')) end = Math.max(end, (dayOpen ?? open) * .98)
  }

  let nextCarry = carryShock
  if (isDayStart && nextCarry) {
    end *= 1 + nextCarry
    nextCarry = 0
  }

  const limit = dayOpen && dayOpen > 0 ? dailyLimitFor(asset) : null
  let limitState: 'up' | 'down' | null = null
  if (forcedLimitDir !== 0 && limit !== null && dayOpen) {
    end = forcedLimitDir > 0 ? dayOpen * (1 + limit) : dayOpen * (1 - limit)
    limitState = forcedLimitDir > 0 ? 'up' : 'down'
    nextCarry = 0
  } else if (limit !== null && dayOpen) {
    const upBound = dayOpen * (1 + limit)
    const downBound = dayOpen * (1 - limit)
    if (price <= upBound + 1e-9 && end >= upBound) {
      const overflow = end / upBound - 1
      nextCarry = Math.min(0.30, nextCarry + overflow)
      end = upBound
      limitState = 'up'
    } else if (price >= downBound - 1e-9 && end <= downBound) {
      const overflow = end / downBound - 1
      nextCarry = Math.max(-0.30, nextCarry + overflow)
      end = downBound
      limitState = 'down'
    }
  }

  return { price: clampPrice(end), loss: creditLoss, limitState, carryShock: nextCarry }
}

// 试算从当前 tick 开始，复用实际逐跳定价（含涨跌停与顺延冲击），且不消耗牌局/社交随机流。
export function forecast(g: Game, id: string, weeks: number): Clue {
  const a = assetById[id], q = g.quotes[id]
  let price = q.price, open = q.weekOpen, dayOpen = q.open, carry = q.carryShock ?? 0
  const returns: number[] = [], defaults: number[] = []
  const maxWeek = g.endless ? g.week + weeks : Math.min(g.week + weeks, g.totalMonths ? g.totalMonths * 4 : TOTAL_WEEKS)
  const localScript = maxWeek > (g.script.at(-1)?.start ?? 0) * 4
    ? ensureMacroForWeek([...g.script], g.seed, maxWeek)
    : g.script
  const simGame = localScript === g.script ? g : { ...g, script: localScript }
  for (let week = g.week; week < maxWeek; week++) {
    const first = week === g.week ? g.tick + Number(g.closed) : 0
    if (week !== g.week) open = price
    const plan = week === g.week ? q : weekPlan(simGame, a, week, price)
    for (let i = first; i < TICKS; i++) {
      if (i % BARS_PER_DAY === 0 && (week !== g.week || i > first || first === 0 && g.closed)) {
        dayOpen = price
      }
      const result = tickPrice(simGame, a, week * TICKS + i, price, open, plan, dayOpen, carry)
      price = result.price
      carry = result.carryShock
      if (result.loss && defaults.at(-1) !== week) defaults.push(week)
    }
    returns.push(price / q.price - 1)
  }
  const pct = (returns.at(-1) ?? 0) * 100
  return {
    assetId: id, week: g.week, untilWeek: g.week + returns.length - 1, returns, defaults,
    keyword: (pct >= 0 ? '看涨 +' : '看跌 ') + pct.toFixed(2) + '%'
  }
}
export function track(g: Game, c: Clue, text = c.keyword) {
  g.insights[c.assetId] = { until: (c.untilWeek + 1) * TICKS, text }
  g.quotes[c.assetId].insight = text
}
export function addEffect(g: Game, id: string, assetId: string, weeks: number, totalReturn = 0) {
  const start = clock(g), duration = Math.round(weeks * TICKS)
  g.effects = g.effects.filter(e => e.id !== id || e.assetId !== assetId)
  const bars = Math.max(1, weeks * (assetById[assetId] ? activeBars(assetById[assetId].category) : TICKS))
  const effect: Game['effects'][number] = { id, assetId, start, until: start + duration, rate: Math.pow(1 + totalReturn, 1 / bars) - 1 }
  g.effects.push(effect)
  return effect
}
/** 按交易日添加市场效果（T027 §3.1 统一按交易日计算） */
export function addDaysEffect(g: Game, id: string, assetId: string, days: number, totalReturn = 0) {
  const start = clock(g), duration = Math.round(days * BARS_PER_DAY)
  g.effects = g.effects.filter(e => e.id !== id || e.assetId !== assetId)
  const barsPerDay = assetById[assetId] ? activeBars(assetById[assetId].category) / DAYS_PER_WEEK : BARS_PER_DAY
  const bars = Math.max(1, days * barsPerDay)
  const effect: Game['effects'][number] = { id, assetId, start, until: start + duration, rate: Math.pow(1 + totalReturn, 1 / bars) - 1 }
  g.effects.push(effect)
  return effect
}
