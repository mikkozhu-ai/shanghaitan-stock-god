import { assets, categories, type Asset } from '../content/assets'
import { isTargetValidForCard, type ItemId } from '../content/cards'
import { careerTierFor } from '../content/career'
import { regimes } from '../content/macro'
import { roster } from '../content/roster'
import { BARS_PER_DAY, TICKS } from './calendar'
import { addSignal } from './intel/signals'
import { exactReturn, nonZeroStrength, tierArrows } from './intel/truth'
import { dateAt, ensureMacroForWeek, periodAt } from './macro'
import { earn, introduction, sendMail, unlock } from './mail'
import { announce, assetById, clock, hasPassive, itemById, type Game } from './model'
import { addDaysEffect, forecast, recordPrice, track } from './prices'
import { sequence } from './rng'
import { eligible, maxEnergy } from './stats'
import { beginProtection, buyHome, canExecute, checkMargins, closePosition, netWorth, profit, settleProtection, trade } from './trading'
import { applies, eventDrift, eventsAt } from './worldEvents'

function invalid(g: Game, message: string) { announce(g, message); return false }
function bind(g: Game, key: ItemId, id: string) {
  if (g.perks[key]) return invalid(g, '同类权益待兑现')
  g.perks[key] = id
  return true
}

/** T028：市场流动性衰减——小资金吃满道具卡红利（100%），千万/亿级资金受盘子容量限制平滑衰减至 0.28 */
export function cardLiquidityScale(g: Game, assetId: string): number {
  const pos = g.positions[assetId]
  const posVal = pos ? pos.qty * g.quotes[assetId].price : 0
  const capitalScale = Math.max(posVal, netWorth(g) * 0.35)
  if (capitalScale <= 300_000) return 1
  return +Math.max(0.28, Math.pow(300_000 / capitalScale, 0.28)).toFixed(3)
}

/** T028：高阶折价/退回/护盾类卡额度封顶，随职级跃迁放宽 */
export function cardNotionalCap(g: Game, baseCap: number): number {
  const career = careerTierFor(g.stats.ability, g.reputation, Object.keys(g.contacts).length)
  return Math.round(baseCap * career.cardCapMul)
}

function scanCard(
  g: Game,
  cardId: ItemId,
  assetId: string,
  weeks: number,
  mode: 'direction' | 'tier' | 'precise' | 'credit',
  labelDays: number,
  prefix = '',
) {
  const card = itemById[cardId]
  const exact = exactReturn(g, assetId, weeks)
  const c = exact.clue
  const ret = exact.totalReturn
  const dir: 1 | -1 = ret >= 0 ? 1 : -1
  const str = nonZeroStrength(ret)
  const until = clock(g) + labelDays * BARS_PER_DAY
  const name = assetById[assetId].name
  let text = ''
  let creditWarning: string | undefined

  if (mode === 'direction') {
    const arrow = dir > 0 ? '▲' : '▼'
    text = `${name} ${labelDays}日 ${arrow}（精确）`
  } else if (mode === 'tier') {
    text = `${prefix ? prefix + ' ' : ''}${tierArrows(dir, str)}`
  } else if (mode === 'credit') {
    creditWarning = c.defaults.length ? '减记周 ' + c.defaults.map(w => w + 1).join('、') : '期内无减记'
    text = `${assetById[assetId].rating} · ${creditWarning}`
  } else {
    const pct = c.returns.map(r => r * 100)
    const sign = ret >= 0 ? '+' : ''
    text = `${sign}${(ret * 100).toFixed(2)}% · 区间 ${Math.min(...pct).toFixed(1)}% 至 ${Math.max(...pct).toFixed(1)}%`
  }

  track(g, c, text)
  g.insights[assetId].until = until
  g.lastClue = c
  const sig = addSignal(g, {
    source: 'card',
    sourceId: cardId,
    cardName: card.name,
    cardTier: card.tier,
    assetId,
    direction: mode === 'credit' && c.defaults.length ? -1 : dir,
    strength: mode === 'direction' ? 1 : mode === 'credit' && c.defaults.length ? 3 : str,
    precise: mode === 'precise' || mode === 'credit' ? ret : undefined,
    confidence: 1,
    from: clock(g),
    until,
    truth: dir,
    quote: text,
    timingLabel: `${labelDays}日`,
    creditWarning,
  })
  if (mode === 'precise' && exact.prices.length > 1) sig.actualPath = [...exact.prices]
  return text
}

function cycleReport(g: Game, extended: boolean) {
  ensureMacroForWeek(g.script, g.seed, g.week + 40)
  const curPeriod = periodAt(g.script, g.week)
  const start = g.script.indexOf(curPeriod)
  const curMonth = Math.floor(g.week / 4)
  const remainMonths = Math.max(1, curPeriod.start + curPeriod.months - curMonth)
  const describe = (month: number) => { const d = dateAt(month * 4); return `${d.year}年${d.month}月` }
  const nextP = g.script[start + 1]
  const curR = regimes[curPeriod.regime]
  const sortedCur = (Object.keys(categories) as (keyof typeof categories)[]).sort((x, y) => curR.drift[y] - curR.drift[x])
  const lines = [
    `当前周期：${curR.name}（还剩约 ${remainMonths} 个月，领涨${categories[sortedCur[0]]}，承压${categories[sortedCur[4]]}）`,
  ]
  if (nextP) {
    const nextR = regimes[nextP.regime]
    const sortedNext = (Object.keys(categories) as (keyof typeof categories)[]).sort((x, y) => nextR.drift[y] - nextR.drift[x])
    lines.push(`下一周期：${describe(nextP.start)}起 ${nextR.name}（领涨${categories[sortedNext[0]]}，承压${categories[sortedNext[4]]}）`)
  }
  if (extended) {
    for (let i = 0; i < 4; i++) {
      lines.push(...eventsAt(g.seed, g.week + i).filter(e => e.layer === 'macro').map(e => `宏观事件：${e.title}`))
    }
  }
  sendMail(g, { category: 'npc', title: extended ? '降息预案密件' : '周期天眼', body: lines.join('。') })
  return lines.join('。')
}

function unlockEligibleNpcByTiers(g: Game, allowed: ('blue' | 'purple' | 'gold')[]): string | null {
  const candidates = roster.filter(n => allowed.includes(n.tier as 'blue' | 'purple' | 'gold') && !g.contacts[n.id] && eligible(g, n))
  if (!candidates.length) return null
  const rng = sequence(g.rng)
  const picked = candidates[Math.floor(rng.next() * candidates.length)]
  g.rng = rng.state
  unlock(g, picked.id)
  return picked.id
}

export function applyCard(
  g: Game,
  key: ItemId,
  a: Asset,
  direction: 1 | -1 = 1,
): string | boolean {
  const cardDef = itemById[key]
  if (!cardDef) return invalid(g, '未知道具卡')
  if (!isTargetValidForCard(cardDef, a, g)) return invalid(g, '该卡不适用于当前标的或持仓')

  const id = a.id
  const p = g.positions[id]
  const time = clock(g)
  const dir: 1 | -1 = direction === -1 ? -1 : 1
  const dirLabel = dir > 0 ? '推涨' : '打压'
  const nextDayOpen = (Math.floor(time / BARS_PER_DAY) + 1) * BARS_PER_DAY

  if (['reverse', 'rewind', 'takeover', 'authenticSeal'].includes(key) && !canExecute(g, id)) return false

  switch (key) {
    // ── 看（See）──
    case 'gossip': return scanCard(g, key, id, 1, 'direction', 5)
    case 'radar': {
      const ranked = assets.filter(b => b.category === a.category)
        .map(b => forecast(g, b.id, 2))
        .sort((x, y) => (y.returns.at(-1) ?? 0) - (x.returns.at(-1) ?? 0))
      const topNames: string[] = []
      const botNames: string[] = []
      for (const c of ranked.slice(0, 2)) {
        const text = scanCard(g, key, c.assetId, 2, 'tier', 10, '领涨')
        topNames.push(`${assetById[c.assetId].name} ${text}`)
      }
      for (const c of ranked.slice(-2)) {
        const text = scanCard(g, key, c.assetId, 2, 'tier', 10, '承压')
        botNames.push(`${assetById[c.assetId].name} ${text}`)
      }
      return `最强：${topNames.join(' / ')}；最弱：${botNames.join(' / ')}`
    }
    case 'eye': return scanCard(g, key, id, 4, 'precise', 20)
    case 'cycle': return cycleReport(g, false)
    case 'policyMemo': return cycleReport(g, true)
    case 'sectorBrief': {
      const tabAssets = assets.filter(b => b.category === a.category)
      const lines: string[] = []
      for (let i = 0; i < 4; i++) {
        for (const ev of eventsAt(g.seed, g.week + i)) {
          const hit = tabAssets.find(b => applies(ev, b))
          if (!hit) continue
          const drift = eventDrift(ev, hit)
          const arrow = drift > 0 ? '▲ 利好' : drift < 0 ? '▼ 利空' : '— 中性'
          lines.push(`W+${i} ${ev.title}（${arrow}）`)
          addSignal(g, {
            source: 'card',
            sourceId: key,
            cardName: cardDef.name,
            cardTier: cardDef.tier,
            assetId: hit.id,
            direction: drift > 0 ? 1 : drift < 0 ? -1 : 0,
            strength: nonZeroStrength(drift),
            confidence: 1,
            from: time,
            until: time + 20 * BARS_PER_DAY,
            truth: drift > 0 ? 1 : drift < 0 ? -1 : 0,
            quote: `${ev.title}（${arrow}）`,
            timingLabel: '20日内',
          })
        }
      }
      const body = lines.length ? lines.join('\n') : '本页未来 20 个交易日暂无重大公告事件'
      sendMail(g, { category: 'market', title: `行业内参 · ${categories[a.category]}`, body })
      return lines.length ? `已揭示本页未来 20 日共 ${lines.length} 条事件` : body
    }
    case 'omniscient': {
      const scored = assets.map(b => ({ asset: b, exact: exactReturn(g, b.id, 2) }))
        .sort((x, y) => y.exact.totalReturn - x.exact.totalReturn)
      const until = time + 10 * BARS_PER_DAY
      for (const { asset: b, exact } of scored) {
        const ret = exact.totalReturn
        const sign = ret >= 0 ? '+' : ''
        g.insights[b.id] = { until, text: `${sign}${(ret * 100).toFixed(1)}%` }
      }
      // 仅将最强 3 只与最弱 3 只写入情报簿，避免 52 条噪音刷屏覆盖人物人脉情报
      const featured = [...scored.slice(0, 3), ...scored.slice(-3)]
      for (const { asset: b } of featured) scanCard(g, key, b.id, 2, 'precise', 10)
      const best = scored[0]
      const worst = scored[scored.length - 1]
      return `全市场 10 日极值透视完成（已入情报簿 6 只核心异动）· 最强 ${best.asset.name} (${(best.exact.totalReturn * 100).toFixed(1)}%) / 最弱 ${worst.asset.name} (${(worst.exact.totalReturn * 100).toFixed(1)}%)`
    }

    // ── 推（Push · 引入市场流动性体量衰减）──
    case 'hype': {
      const scale = cardLiquidityScale(g, id)
      const flow = 0.03 * (hasPassive(g, 'press') ? 1.25 : 1) * scale * dir
      addDaysEffect(g, key, id, 3, flow).direction = dir
      return `${a.name} 3日${dirLabel} ${Math.abs(flow * 100).toFixed(1)}%${scale < 0.99 ? `（大资金流动性系数 ${Math.round(scale * 100)}%）` : ''}`
    }
    case 'probe': {
      const scale = cardLiquidityScale(g, id)
      const flow = 0.06 * scale * dir
      addDaysEffect(g, key, id, 5, flow).direction = dir
      return `${a.name} 5日${dirLabel} ${Math.abs(flow * 100).toFixed(1)}%`
    }
    case 'ignite': {
      const scale = cardLiquidityScale(g, id)
      const flow = 0.12 * (hasPassive(g, 'press') ? 1.25 : 1) * scale * dir
      addDaysEffect(g, key, id, 5, flow).direction = dir
      return `${a.name} 5日${dirLabel} ${Math.abs(flow * 100).toFixed(1)}%`
    }
    case 'limitBoard': {
      const scale = cardLiquidityScale(g, id)
      g.effects = g.effects.filter(e => e.id !== key || e.assetId !== id)
      if (netWorth(g) > 8_000_000) {
        const flow = 0.10 * scale * dir
        addDaysEffect(g, 'ignite', id, 1, flow).direction = dir
        return `${a.name} 资金体量过大未能强封一字板，转为次日${dirLabel} ${Math.abs(flow * 100).toFixed(1)}%`
      }
      g.effects.push({ id: key, assetId: id, start: nextDayOpen, until: nextDayOpen + BARS_PER_DAY, rate: dir * 0.35, direction: dir })
      return `${a.name} 次日开盘直接${dir > 0 ? '一字涨停' : '一字跌停'}`
    }
    case 'rally': {
      const scale = cardLiquidityScale(g, id)
      g.effects = g.effects.filter(e => e.id !== key || e.assetId !== id)
      if (netWorth(g) > 8_000_000) {
        const flow = 0.24 * scale * dir
        addDaysEffect(g, 'ignite', id, 3, flow).direction = dir
        return `${a.name} 盘子容量受限，游资连板转为 3 日强力${dirLabel} ${Math.abs(flow * 100).toFixed(1)}%`
      }
      g.effects.push({ id: key, assetId: id, start: nextDayOpen, until: nextDayOpen + 3 * BARS_PER_DAY, rate: dir * 0.35, direction: dir })
      return `${a.name} 未来连续 3 日${dir > 0 ? '涨停' : '跌停'}`
    }
    case 'takeover': {
      const scale = cardLiquidityScale(g, id)
      const delta = 0.35 * scale * dir
      const mult = Math.max(0.5, 1 + delta)
      recordPrice(g.quotes[id], g.quotes[id].price * mult, false)
      checkMargins(g)
      return `${a.name} ${dir > 0 ? `联合举牌立即拉升 +${(delta * 100).toFixed(1)}%` : `财务造假曝光立即暴跌 ${(delta * 100).toFixed(1)}%`}`
    }
    case 'blockDesk': {
      const scale = cardLiquidityScale(g, id)
      const flow = 0.25 * scale
      addDaysEffect(g, key, id, 10, flow).direction = 1
      const forecastText = scanCard(g, key, id, 2, 'precise', 10)
      return `${a.name} 10日 +${(flow * 100).toFixed(1)}% 买盘 · ${forecastText}`
    }
    case 'shortList': {
      const scale = cardLiquidityScale(g, id)
      const flow = -0.15 * scale
      addDaysEffect(g, key, id, 10, flow).direction = -1
      return `${a.name} 10日 ${(flow * 100).toFixed(1)}% 卖压，期间融券免息`
    }

    // ── 保（Guard）──
    case 'stopNote': {
      if (!p) return invalid(g, '请选择已有持仓')
      p.stopUntil = time + 20 * BARS_PER_DAY
      return `${a.name} 已挂 20 日 −8% 自动止损`
    }
    case 'put': {
      if (!p && !g.homes[id]) return invalid(g, '请选择已有持仓')
      settleProtection(g, id)
      addDaysEffect(g, key, id, 20)
      beginProtection(g, id)
      return `${a.name} 20 日内亏损减半`
    }
    case 'reverse': {
      if (!p || a.category === 'alt') return invalid(g, '请选择非藏品持仓')
      const next = structuredClone(g)
      closePosition(next, id, false, true)
      const qty = Math.min(p.qty, Math.floor(next.cash / g.quotes[id].price))
      if (!trade(next, id, p.side === 'long' ? 'short' : 'long', 1, 1, { units: qty, free: true })) {
        return invalid(g, '现金不足以反手建仓')
      }
      Object.assign(g, next)
      return `${a.name} 已免费反手`
    }
    case 'floor': {
      if (!p && !g.homes[id]) return invalid(g, '请选择已有持仓')
      addDaysEffect(g, key, id, 20)
      return `${a.name} 20 日内单日最多跌 2%`
    }
    case 'shield': {
      const ids = [...Object.keys(g.positions), ...Object.keys(g.homes)]
      for (const target of ids) settleProtection(g, target)
      const protection = addDaysEffect(g, key, 'global', 20)
      protection.budget = Math.max(0, Math.min(netWorth(g) * 0.2, cardNotionalCap(g, 400_000)))
      for (const target of ids) beginProtection(g, target)
      return `全账户 20 日熔断护盾已开启（补偿上限 ¥${Math.round(protection.budget).toLocaleString('zh-CN')}）`
    }
    case 'rewind': {
      if (!p || profit(p, g.quotes[id].price) >= -0.005) return invalid(g, '请选择处于浮亏的持仓')
      const floatingLoss = Math.abs(profit(p, g.quotes[id].price))
      const cap = cardNotionalCap(g, 200_000)
      const covered = Math.min(floatingLoss, cap)
      const uncappedLoss = floatingLoss - covered
      g.cash += Math.max(0, p.margin - uncappedLoss) + p.openingFees
      g.ledger.incidental += p.openingFees
      g.ledger.realizedByCat[a.category] ??= 0
      delete g.positions[id]
      return uncappedLoss > 1
        ? `${a.name} 浮亏按额度上限退回（抵扣亏损 ¥${Math.round(covered).toLocaleString('zh-CN')}）`
        : `${a.name} 浮亏持仓已按成本全额退回`
    }
    case 'creditLine': {
      if (!a.coupon) return invalid(g, '请选择固收信用债')
      scanCard(g, key, id, 12, 'credit', 60)
      addDaysEffect(g, key, id, 60)
      return `${a.name} 60 日免减记、票息翻倍`
    }

    // ── 省（Save）──
    case 'fee': return bind(g, key, 'global')
    case 'blockEntry': {
      const prev = g.perks.blockEntry
      if (prev && assetById[prev]?.category === 'fi') delete g.perks.blockEntry
      return bind(g, key, id)
    }
    case 'discount': {
      const cap = cardNotionalCap(g, 250_000)
      const maxUnits = a.down ? undefined : Math.max(1, Math.floor(Math.min(g.cash * 0.25, cap) / (g.quotes[id].price * 0.85)))
      const ok = a.down
        ? buyHome(g, id, false, Math.max(0.85, 1 - Math.min(g.quotes[id].price * 0.15, cap) / g.quotes[id].price))
        : trade(g, id, 'long', 1, 0.25, { factor: 0.85, units: maxUnits })
      return ok ? `${a.name} 已按折价额度买入（上限 ¥${cap.toLocaleString('zh-CN')}）` : false
    }
    case 'down': return bind(g, key, id)
    case 'vipSeat': {
      addDaysEffect(g, key, 'global', 60)
      return '贵宾席位生效：60 日内交易费全免、融券免息'
    }
    case 'half': {
      const cap = cardNotionalCap(g, 600_000)
      const ok = a.down
        ? buyHome(g, id, false, Math.max(0.5, 1 - Math.min(g.quotes[id].price * 0.5, cap) / g.quotes[id].price))
        : trade(g, id, 'long', 1, 0.25, { factor: 0.5, units: 1 })
      return ok ? `${a.name} 已按半价额度入手（折让上限 ¥${cap.toLocaleString('zh-CN')}）` : false
    }
    case 'familyCheque': return bind(g, key, id)

    // ── 补（Boost）──
    case 'coffee': {
      g.energy = Math.min(maxEnergy(g), g.energy + 3)
      return `精力 +3（当前 ${g.energy}）`
    }
    case 'intro': {
      const unlockedId = unlockEligibleNpcByTiers(g, ['blue'])
      if (unlockedId) return `通过名片结识了 ${roster.find(n => n.id === unlockedId)?.name ?? ''}`
      g.reputation = Math.min(100, g.reputation + 5)
      introduction(g, ['blue', 'purple'])
      return '暂无达门槛的蓝卡人脉，已转赠引荐来信与声望 +5'
    }
    case 'rebate': {
      const amount = Math.round(Math.max(20_000, netWorth(g) * 0.03))
      earn(g, amount)
      return `小额分红到账 ¥${amount.toLocaleString('zh-CN')}`
    }
    case 'letter': {
      const unlockedId = unlockEligibleNpcByTiers(g, ['gold', 'purple'])
      if (unlockedId) return `凭大佬私信结识了 ${roster.find(n => n.id === unlockedId)?.name ?? ''}`
      // 没有可结识的人时，改为一条金卡可信度（90%）传闻
      const ranked = assets
        .map(b => ({ b, ex: exactReturn(g, b.id, 2) }))
        .sort((x, y) => Math.abs(y.ex.totalReturn) - Math.abs(x.ex.totalReturn))
      const pick = ranked[0]
      const truthDir: 1 | -1 = pick.ex.totalReturn >= 0 ? 1 : -1
      const str = nonZeroStrength(pick.ex.totalReturn)
      const quote = `大佬私信转线：${pick.b.name} 未来两周偏${truthDir > 0 ? '强' : '弱'}（${tierArrows(truthDir, str)}，金卡口径）`
      addSignal(g, {
        source: 'card',
        sourceId: key,
        cardName: cardDef.name,
        cardTier: cardDef.tier,
        assetId: pick.b.id,
        direction: truthDir,
        strength: str,
        confidence: 0.9,
        from: time,
        until: time + 2 * TICKS,
        truth: truthDir,
        quote,
        timingLabel: '两周内',
      })
      sendMail(g, { category: 'npc', title: '大佬私信 · 金卡口径传闻', body: quote, assetId: pick.b.id })
      return quote
    }
    case 'dividend': {
      const amount = Math.round(Math.max(250_000, netWorth(g) * 0.08))
      earn(g, amount)
      return `私募分红到账 ¥${amount.toLocaleString('zh-CN')}`
    }
    case 'godMode': {
      addDaysEffect(g, key, 'global', 5)
      return '股神附体：5 个交易日内新开仓盈利翻倍'
    }
    case 'authenticSeal': {
      if (!p || p.side !== 'long' || a.sector !== '高端画作') return invalid(g, '请选择自有画作持仓')
      recordPrice(g.quotes[id], g.quotes[id].price * 1.2, false)
      return `${a.name} 获朵云轩鉴印，重估 +20%`
    }
  }
}
