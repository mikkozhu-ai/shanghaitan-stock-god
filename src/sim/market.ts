import { lifeTerms, updateLife } from './lifeLine'
import { outingRules } from '../content/outing'
import { expireDinners } from './introductions'
import { passiveValues } from '../content/social'
import { recoverFavor } from './relationships'
import { hardshipWeek } from './hardship'
import { passiveAmount, passiveStrength } from './model'
import { checkCircle, refreshDerivedStats } from './derivedStats'
import { startGrowthWeek } from './training'
import { beatOf } from '../content/beats'
import { intelTuning } from '../content/intelTuning'
import { netWorthMilestones } from '../content/tradeTitles'
import { calendarAt, BARS_PER_DAY, BARS_PER_SESSION, isMarketOpen, sessionAt } from './calendar'
import { maxEnergy, warningDays } from './stats'
import { dailyEnergyGain, hasStatUnlock, weekendEnergyGain } from './statUnlocks'
import { checkAchievements, grantAchievement, maybeIssueCommission, progressCommissions } from './bonds'
import { assets } from '../content/assets'
import { origins } from '../content/origins'
import { npcById, type PassiveEffect } from '../content/roster'
import { regimes } from '../content/macro'
import { hasPassive, TICKS, clock, assetById, report, weeklyMinigameCap, type Game } from './model'
import { ensureMacroForWeek, periodAt, stamp, TOTAL_MONTHS, dateAt } from './macro'
import { beginProtection, checkMargins, netWorth, profit, settleProtection, weeklyInterest } from './trading'
import { updateAnnualDividends } from './dividends'
import { archiveStatement, settleMonth } from './billing'
import { activeEvents, applies, eventDrift, eventsAt, type WorldEvent } from './worldEvents'
import { recordPrice, tickPrice, weekPlan } from './prices'
import { sendMail } from './mail'
import { sequence } from './rng'
import { runCardOrders } from './cardOrders'
import { createNewsSignals, formatNewsBody, primaryAssetOfEvent } from './intel/newsCopy'
import { deliverPassiveRumor, deliverProactiveEventRumor } from './intel/rumor'
import { addSignal, settleSignals } from './intel/signals'
import { dayKey, settleInvestments } from './cityEvents'
import { upcomingThemeAt } from './themes'

export { recordPrice }

export function bulletin(e: WorldEvent, time = e.triggerTick) {
  const scope = { macro: '宏观快讯', industry: '产业快讯', company: '公司公告' }[e.layer]
  return { title: '【' + scope + '】' + e.title, body: formatNewsBody(e, time) }
}

function checkMilestones(g: Game) {
  const worth = netWorth(g)
  for (const m of netWorthMilestones) {
    if (worth < m.amount || g.unlockedMilestones.includes(m.amount)) continue
    g.unlockedMilestones.push(m.amount)
    g.worthHistory.push({ week: g.week, worth: Math.round(worth), milestone: m.amount })
    if (m.amount === 5_000_000) { g.ktvLeft++; g.tableLeft++ }
    g.lastMilestone = { id: g.noticeId + 1, amount: m.amount }
    report(g, `达成净资产里程碑 ¥${m.label} · ${m.unlockText}`)
  }
}

function deliverEvents(g: Game, time: number) {
  const lead = warningDays(g) * BARS_PER_DAY
  const entrustedNpcs = Object.entries(g.contacts)
    .filter(([, lv]) => lv >= intelTuning.unlockLevel.entrust)
    .map(([id]) => id)

  for (const event of g.weekEvents ?? []) {
    if (time === event.triggerTick) {
      const date = calendarAt(g.week, g.tick, event.session === '盘后')
      const postedAt = date + ' · ' + event.session + (event.session === '盘前' ? '公告' : '快讯')
      const copy = bulletin(event, time)
      const mail = sendMail(g, {
        category: 'market',
        assetId: primaryAssetOfEvent(event),
        event,
        postedAt,
        title: copy.title,
        body: copy.body,
      })
      createNewsSignals(g, event, mail.id)
      continue
    }
    if (lead > 0 && time < event.triggerTick && time >= event.triggerTick - lead) {
      for (const npcId of entrustedNpcs) {
        const key = `${event.week}/${event.layer}/${npcId}`
        if (g.warnedEvents?.includes(key)) continue
        let bestId = ''
        let bestDrift = 0
        for (const id of beatOf(npcId)) {
          const a = assetById[id]
          if (!a) continue
          const d = eventDrift(event, a)
          if (Math.abs(d) > Math.abs(bestDrift)) {
            bestDrift = d
            bestId = id
          }
        }
        if (!bestId || bestDrift === 0) continue
        g.warnedEvents = [...(g.warnedEvents ?? []), key]
        deliverProactiveEventRumor(g, npcId, event, bestId, bestDrift)
      }
    }
  }
}

function passiveRoll(g: Game, passive: PassiveEffect) {
  const chance = passiveAmount(g, passive)
  if (!chance) return false
  const rng = sequence(g.rng)
  const result = rng.next() < chance
  g.rng = rng.state
  return result
}

export function prepareWeek(g: Game) {
  ensureMacroForWeek(g.script, g.seed, g.week + 16)
  const events = activeEvents(g.seed, g.week, g.factorStartWeek)
  updateLife(g)
  settleInvestments(g)
  g.effects = g.effects.filter(e => e.until > clock(g))
  for (const a of assets) {
    const q = g.quotes[a.id]
    q.weekOpen = q.price
    Object.assign(q, weekPlan(g, a, g.week, q.price, events))
    if (g.insights[a.id]?.until <= clock(g)) delete g.insights[a.id]
    q.insight = g.insights[a.id]?.text ?? (hasPassive(g, 'riskIcons') && a.coupon ? '信用评级 ' + a.rating : '')
  }
  const upcoming = eventsAt(g.seed, g.week + 1)
  g.weekEvents = [...events.filter(e => e.week === g.week), ...upcoming]
  g.warnedEvents = (g.warnedEvents ?? []).filter(key => Number(key.split('/')[0]) >= g.week)
  const rng = sequence(g.seed ^ Math.imul(g.week + 1, 532373))
  const watchlist = assets.filter(a => a.category === origins[g.person.origin].wind)
  const focus = watchlist[Math.floor(rng.next() * watchlist.length)]
  if (!g.quotes[focus.id].insight) g.quotes[focus.id].insight = '出身关注'
  const auction = upcoming.find(e => e.title.includes('拍卖'))
  const painting = auction && assets.find(a => a.sector === '高端画作' && applies(auction, a))
  if (g.script.some(p => p.start * 4 === g.week + 2) && passiveRoll(g, 'macroWatch')) {
    sendMail(g, { category: 'npc', npcId: 'g02', title: '两周后宏观切换', body: regimes[periodAt(g.script, g.week + 2).regime].name })
  }
  // P0-2：题材炒作启动前一周发送带“题材”字样的传闻或市场风向
  const nextTheme = upcomingThemeAt(g.seed, g.week + 1)
  if (nextTheme) {
    const a = assetById[nextTheme.assetId]
    const speakerId = Object.keys(g.contacts).find(id => beatOf(id).includes(nextTheme.assetId))
    const quote = `市场游资正在暗中酝酿${nextTheme.name}，${a.name}下周起可能进入高波炒作期，注意节奏与回落风险。`
    const now = clock(g)
    const mail = sendMail(g, {
      category: speakerId ? 'npc' : 'market',
      npcId: speakerId,
      assetId: nextTheme.assetId,
      postedAt: calendarAt(g.week, g.tick) + ' · 盘面风向',
      title: speakerId ? `${npcById[speakerId].name} · ${nextTheme.name}` : `【题材风向】${a.name}获资金聚焦`,
      body: quote,
    })
    addSignal(g, {
      source: speakerId ? 'npc' : 'news',
      sourceId: speakerId ?? mail.id,
      mailId: mail.id,
      topic: speakerId ? 'rumor' : undefined,
      assetId: nextTheme.assetId,
      direction: nextTheme.direction,
      strength: 3,
      confidence: speakerId ? 0.85 : 1,
      from: now,
      until: now + (nextTheme.hypeWeeks + 1) * TICKS,
      truth: nextTheme.direction,
      quote,
      timingLabel: nextTheme.name,
      proactive: true,
    })
  }
  const forecasts: [string, boolean, string?][] = [
    ['n03', g.week % 4 === 0 && rng.next() < passiveValues.fabWatch], ['b05', g.week % 12 === 0],
    ['b07', g.week % 12 === 10], ['p01', g.week % 12 === 10], ['n10', g.week % 12 === 0],
    ['b04', Math.abs(g.quotes.cm2.steps[0]) > .028 / Math.sqrt(TICKS)], ['n11', !!painting, painting?.id],
  ]
  for (const [npc, due, target] of forecasts) {
    const id = target ?? npcById[npc].companyAssetId
    if (id && due && g.crew.includes(npc) && rng.next() < passiveStrength(g, npcById[npc].passiveEffect as PassiveEffect)) deliverPassiveRumor(g, npc, id)
  }
}

function advanceWeek(g: Game) {
  const totalWeeks = (g.totalMonths || TOTAL_MONTHS) * 4
  if (!g.endless && g.week >= totalWeeks - 1) {
    g.ended = true; g.news.push({ week: g.week, text: stamp(g.week) + ' 全市场收盘' }); return
  }
  g.week++; recoverFavor(g); hardshipWeek(g); startGrowthWeek(g); g.tick = 0; g.outing.attended = {}
  g.ktvLeft = weeklyMinigameCap(g)
  g.tableLeft = weeklyMinigameCap(g)
  ensureMacroForWeek(g.script, g.seed, g.week + 16)
  if (dateAt(g.week).month === 1 && g.week % 4 === 0) {
    g.person.age++
  }
  resetOpen(g)
  prepareWeek(g)
  // T026 §4.2 属性 100 门槛特效 + §4.3 委托派发与过期清理
  progressCommissions(g, { type: 'tickCheck' })
  maybeIssueCommission(g)
  if (g.week % 4 === 0 && hasStatUnlock(g, 'background', 100)) {
    deliverPassiveRumor(g, 'r02', 'cn10')
  }
  const quarter = Math.floor(g.week / 12)
  if (hasStatUnlock(g, 'wealth', 100) && g.quarterDiscountUsed !== quarter && !g.perks.blockEntry) {
    g.quarterDiscountUsed = quarter
    g.perks.blockEntry = 'cm1'
    report(g, '财力 100 特权：本季度获得一次大宗折价（黄金 95 折建仓）机会')
  }
  checkAchievements(g)
}
export function continueEndless(g: Game) {
  if (!g.ended) return
  g.ended = false
  g.endless = true
  g.script = [...g.script]
  ensureMacroForWeek(g.script, g.seed, g.week + 24)
  if (g.closed && g.tick === TICKS - 1) {
    advanceWeek(g)
  }
  report(g, '已开启无尽模式 · 自由推进上海滩生涯')
}
export function confirmStatement(g: Game) {
  if (!g.pendingStatement) return
  const totalWeeks = (g.totalMonths || TOTAL_MONTHS) * 4
  if (dateAt(g.week).month === 12 && (g.endless || g.week + 1 < totalWeeks)) updateAnnualDividends(g)
  archiveStatement(g)
  g.energy = Math.min(maxEnergy(g), g.energy + weekendEnergyGain(g) + Number(passiveRoll(g, 'restBonus')))
  advanceWeek(g)
  refreshDerivedStats(g)
}
function resetOpen(g: Game) {
  g.closed = false
  g.session = sessionAt(g.tick)
  g.phase = 'trading'
  // T026 §3：每个交易日开盘自动回复精力（基础 +2，体力 50 为 +3）
  if (g.session === 'day') {
    g.energy = Math.min(maxEnergy(g), g.energy + Math.max(0, dailyEnergyGain(g) + lifeTerms(g).recovery + Number(g.tick === 0 && passiveRoll(g, 'coffeeBreak')) - (g.outing.sleepless ? outingRules.dawnPenalty : 0)))
    g.outing.sleepless = false
  }
  for (const a of assets) {
    if (g.session === 'night' ? a.category === 'global' : isMarketOpen(a.category, 'day')) {
      g.quotes[a.id].open = g.quotes[a.id].price
      g.quotes[a.id].limitState = null
    }
  }
}
const blocked = (g: Game) => Boolean(g.pendingLifeEvent || g.pendingStatement || g.ended || g.activeMinigame || g.pendingOffer || g.pendingCard || g.pendingCityEvent)
export function openNextSession(g: Game) {
  if (!g.closed || blocked(g)) return
  expireDinners(g)
  if (g.phase === 'weekend') {
    grantAchievement(g, 'ach_weekend')
    return advanceWeek(g)
  }
  if (g.tick === TICKS - 1) return advanceWeek(g)
  g.tick++
  resetOpen(g)
}
export { openNextSession as openNextDay }

export function tickMarket(g: Game) {
  if (g.closed || blocked(g)) return
  const time = clock(g)
  const today = dayKey(g)
  deliverEvents(g, time)
  for (const a of assets) {
    const q = g.quotes[a.id], p = g.positions[a.id]
    if (g.insights[a.id]?.until <= time) {
      delete g.insights[a.id]
      q.insight = ''
    }
    const holding = p ?? g.homes[a.id]
    if (holding && !holding.protection) beginProtection(g, a.id)
    if (p) {
      g.ledger.interest += weeklyInterest(g, p, a.id) / TICKS
    }
    if (!isMarketOpen(a.category, g.session)) {
      if (holding?.protection && time + 1 >= holding.protection.until) settleProtection(g, a.id)
      continue
    }
    const result = tickPrice(g, a, time, q.price, q.weekOpen, q, q.open, q.carryShock ?? 0)
    q.limitState = result.limitState
    q.carryShock = result.carryShock
    if (result.loss && p?.side === 'long' && hasPassive(g, 'underwriter') && !g.creditRescued) {
      const payout = q.price * p.qty * result.loss
      g.cash += payout; g.ledger.incidental += payout; g.creditRescued = true
    }
    recordPrice(q, result.price)
    if (p) {
      const curRetPct = p.entry > 0 ? ((result.price - p.entry) / p.entry) * 100 * (p.side === 'long' ? 1 : -1) : 0
      p.peakPct = Math.max(p.peakPct ?? 0, curRetPct)
      p.troughPct = Math.min(p.troughPct ?? 0, curRetPct)
      const dayPct = q.open > 0 ? (q.price / q.open - 1) * 100 : 0
      g.bannerSeenDay ??= {}
      if ((q.limitState !== null || Math.abs(dayPct) >= 5.5) && g.bannerSeenDay[a.id] !== today) {
        const sameDir = (dayPct > 0 && p.side === 'long') || (dayPct < 0 && p.side === 'short')
        const leadDays = Math.max(0, Math.floor((time - (p.openedAt ?? time)) / BARS_PER_DAY))
        g.bannerSeenDay[a.id] = today
        if (q.limitState === 'up' && p.side === 'long') grantAchievement(g, 'ach_limit_up')
        if (sameDir) {
          g.predictionHits++
          refreshDerivedStats(g)
          grantAchievement(g, 'ach_reveal_hit')
        }
        g.revealBanner = {
          id: g.noticeId + 1,
          kind: sameDir ? 'hit' : 'trap',
          assetId: a.id,
          assetName: a.name,
          npcId: sameDir ? p.signalNpcId : undefined,
          leadDays,
          movePct: dayPct,
          pnl: Math.round(profit(p, q.price)),
          limitState: q.limitState,
        }
      }
    }
    if (result.loss) {
      const title = '【债务公告】' + a.name + '确认本金减记'
      g.news.push({ week: g.week, text: title })
      if (!q.eventLosses?.[g.tick]) sendMail(g, { category: 'market', assetId: a.id, title,
        postedAt: calendarAt(g.week, g.tick) + ' · 盘中快讯', body: '受托机构已登记本次未兑付本金。' })
    }
    if (holding?.protection && time + 1 >= holding.protection.until) settleProtection(g, a.id)
  }
  for (const a of assets) if (isMarketOpen(a.category, g.session)) runCardOrders(g, a)
  settleSignals(g, time + 1)
  checkMargins(g)
  checkMilestones(g)
  if ((g.tick + 1) % BARS_PER_SESSION) { g.tick++; return }
  g.closed = true
  checkCircle(g)
  if (g.session === 'night') {
    progressCommissions(g, { type: 'tickCheck' })
    checkAchievements(g)
  }
  if (g.tick === TICKS - 1 && g.week % 4 === 3) {
    g.phase = 'statement'
    settleMonth(g)
  } else if (g.tick === TICKS - 1) {
    // T026 §4.1：每周五夜盘收盘进入周末阶段，精力 +4（体力 100 为 +7）
    g.phase = 'weekend'
    g.energy = Math.min(maxEnergy(g), g.energy + weekendEnergyGain(g) + Number(passiveRoll(g, 'restBonus')))
  } else {
    g.phase = g.session === 'day' ? 'breakToNight' : 'breakToDay'
  }
}
export function nextDay(g: Game) {
  if (blocked(g)) return
  if (g.session === 'day') {
    while (!g.closed) tickMarket(g)
    openNextSession(g)
  }
  while (!g.closed && !blocked(g)) tickMarket(g)
  openNextSession(g)
}
export function nextMonth(g: Game) {
  if (g.activeMinigame || g.pendingOffer || g.pendingCard || g.pendingCityEvent) return
  while (!blocked(g)) nextDay(g)
}

/** P2 空仓快捷快进：直跳下一条市场新闻、传闻或月结（最多快进 20 个交易日） */
export function jumpToNextEvent(g: Game) {
  if (blocked(g)) return
  const startInbox = g.inbox.length
  const startSignals = g.signals.length
  const maxSteps = 20 * BARS_PER_DAY
  for (let i = 0; i < maxSteps; i++) {
    if (g.closed) {
      openNextSession(g)
      if (blocked(g)) break
    } else {
      tickMarket(g)
    }
    if (blocked(g)) break
    if (g.inbox.length > startInbox || g.signals.length > startSignals) break
  }
}
