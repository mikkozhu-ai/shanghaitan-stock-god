import { outingRules } from '../content/outing'
import { growth, reputationFromXp } from '../content/growth'
import { changeFavor } from './relationships'
import { socialRules } from '../content/social'
import { changeReputation, convertedReward, refreshDerivedStats } from './derivedStats'
import { cityEventById, cityEvents } from '../content/cityEvents'
import { equipment, type DistrictId } from '../content/places'
import { roster } from '../content/roster'
import { BARS_PER_DAY, TICKS } from './calendar'
import { applyRumorFilter, rumorHash } from './intel/rumor'
import { addSignal } from './intel/signals'
import { exactReturn, nonZeroStrength, tierArrows, upcomingEvents } from './intel/truth'
import { earn, sendMail, unlock } from './mail'
import { announce, assetById, clock, report, type Game, type PendingCityEvent } from './model'
import { addEffect } from './prices'
import { sequence } from './rng'
import { eligible, maxEnergy, train } from './stats'

export function dayKey(g: Game): number {
  return g.week * 5 + Math.floor(g.tick / BARS_PER_DAY)
}

export function cityEventHash(seed: number, ...parts: (string | number)[]): number {
  let h = (seed ^ 0x4b1d9c37) >>> 0
  const key = parts.join('|')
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

export function maybeTriggerCityEvent(g: Game, districtId: DistrictId, venueId: string): PendingCityEvent | null {
  const today = dayKey(g)
  if (g.pendingCityEvent) return null
  const h = cityEventHash(g.seed, 'trigger', today, districtId, venueId, g.venueLog.strollCount)
  const rng = sequence(h)
  if (rng.next() >= outingRules.cityChance) return null
  const pool = cityEvents.filter(e => e.districtId === districtId && e.choices.some(c =>
    (!c.energyCost || c.energyCost <= g.energy) && (!c.cashCost || c.cashCost <= g.cash)))
  if (!pool.length) return null
  const unseen = pool.filter(e => !(g.seenCityEvents ?? []).includes(e.id))
  if (!unseen.length) return null
  const list = unseen
  const picked = list[Math.floor(rng.next() * list.length)]
  g.venueLog.cityEventDay = today
  g.seenCityEvents ??= []
  if (!g.seenCityEvents.includes(picked.id)) g.seenCityEvents.push(picked.id)
  g.pendingCityEvent = { eventId: picked.id, districtId, dayKey: today }
  return g.pendingCityEvent
}

export function emitStreetRumor(g: Game, label: string, assetId: string, tier: 'normal' | 'blue', key: string) {
  const exact = exactReturn(g, assetId, 2)
  const truthDir: 1 | -1 = exact.totalReturn >= 0 ? 1 : -1
  const truthStr = nonZeroStrength(exact.totalReturn)
  const h = rumorHash(g.seed, key, g.week, 'rumor', assetId)
  const filtered = applyRumorFilter(truthDir, truthStr, tier, 1, 'rumor', h)
  const name = assetById[assetId].name
  const quote = `${label}：未来两周 ${name} 走势偏${filtered.direction > 0 ? '强' : '弱'}（${tierArrows(filtered.direction, filtered.strength)}）。`
  const now = clock(g)
  addSignal(g, {
    source: 'street',
    topic: 'rumor',
    assetId,
    direction: filtered.direction,
    strength: filtered.strength,
    confidence: filtered.confidence,
    from: now,
    until: now + 2 * TICKS,
    truth: truthDir,
    quote,
    timingLabel: '两周内',
  })
  return `${name} ${tierArrows(filtered.direction, filtered.strength)}`
}

export function resolveCityEvent(g: Game, choiceId: string) {
  const pending = g.pendingCityEvent
  if (!pending) return
  const def = cityEventById[pending.eventId]
  const choice = def?.choices.find(c => c.id === choiceId)
  if (!def || !choice) return
  if (choice.energyCost && g.energy < choice.energyCost) return announce(g, '精力不足')
  if (choice.cashCost && g.cash < choice.cashCost) return announce(g, '现金不足')

  const energyBefore = g.energy, cashBefore = g.cash
  if (choice.energyCost) g.energy -= choice.energyCost
  if (choice.cashCost) {
    g.cash -= choice.cashCost
    g.ledger.services += choice.cashCost
  }

  const rng = sequence(cityEventHash(g.seed, 'resolve', pending.dayKey, def.id, choiceId))
  const roll = rng.next()
  const month = Math.floor(g.week / 4)
  let outcome = `${def.title} · 无事发生`

  switch (`${def.id}:${choiceId}`) {
    case 'bund_wallet:police':
      changeReputation(g, 3, '城市事件')
      outcome = '交还巡警，声望 +3'
      break
    case 'bund_wallet:contact': {
      const purples = roster.filter(n => n.tier === 'purple' && !g.contacts[n.id] && eligible(g, n))
      if (roll < 0.5 && purples.length) {
        const picked = purples[Math.floor(rng.next() * purples.length)]
        unlock(g, picked.id)
        outcome = `失主感激相邀，结识紫卡人物 ${picked.name}`
      } else {
        earn(g, 2000)
        outcome = '失主送上 ¥2,000 谢礼'
      }
      break
    }
    case 'bund_note:take': {
      const pool = ['cn1', 'cn3', 'cn6', 'cn10', 'gl7', 'gl11']
      const target = pool[Math.floor(roll * pool.length)]
      const tag = emitStreetRumor(g, '老茶客纸条', target, 'normal', 'bund_note_' + pending.dayKey)
      outcome = `收下纸条，获传闻：${tag}`
      break
    }
    case 'bund_note:decline':
      convertedReward(g, 'background', growth.formerXp.teaNote)
      outcome = `克制守矩，声望 +${reputationFromXp(growth.formerXp.teaNote)}`
      break
    case 'bund_singer:drink':
      outcome = `相谈甚欢，魅力经验 +${train(g, { charm: 8 }).charm ?? 0}`
      break
    case 'ljz_badge:return':
      changeReputation(g, 3, '城市事件')
      outcome = '归还工牌，声望 +3'
      break
    case 'ljz_badge:sneak': {
      const ljzBeat = ['cn1', 'cn5', 'cn10', 'fi5', 'fi7', 'gl2']
      const hits = upcomingEvents(g, ljzBeat, 2)
      const target = hits[0]?.assetId ?? ljzBeat[Math.floor(rng.next() * ljzBeat.length)]
      const tag = emitStreetRumor(g, '内场路演风声', target, 'blue', 'ljz_badge_' + pending.dayKey)
      if (roll < 0.2) {
        changeReputation(g, -5, '城市事件')
        outcome = `拿到风声（${tag}），但出门被安保识破，声望 −5`
      } else {
        outcome = `顺利听到内场风声：${tag}`
      }
      break
    }
    case 'ljz_ma:eavesdrop': {
      const pool = ['cn10', 'cn11', 'gl7', 'cn5']
      const target = pool[Math.floor(roll * pool.length)]
      const tag = emitStreetRumor(g, '邻座并购传闻', target, 'normal', 'ljz_ma_' + pending.dayKey)
      outcome = `记下只言片语：${tag}`
      break
    }
    case 'ljz_ma:headphones':
      outcome = `专注研读财报，能力经验 +${train(g, { ability: 4 }).ability ?? 0}`
      break
    case 'ljz_headhunter:interview':
      g.cityBuffs.salaryBonusMonth = month
      outcome = '面试拿到竞品报价，本月薪资 +30%'
      break
    case 'ja_queue:queue':
      g.cityBuffs.gearDiscount = 0.85
      outcome = '拿到品牌预留凭证，下一件装备享 85 折'
      break
    case 'ja_queue:scalper': {
      const unowned = equipment.filter(e => e.shopId === 'jinganMall' && !g.equipment.includes(e.id))
      if (unowned.length) {
        const gear = unowned[0]
        g.equipment.push(gear.id)
        outcome = `黄牛交货，直接入手 ${gear.name}`
      } else {
        changeReputation(g, 3, '城市事件')
        outcome = '静安寺装备已集齐，转手加价转出，声望 +3'
      }
      break
    }
    case 'ja_lot:read':
      if (roll < 0.5) {
        g.incensePity = true
        outcome = '抽得上上签：下次商K/牌局保底对子'
      } else {
        g.perks.fee = 'global'
        outcome = '抽得下下签“破财消灾”：下一笔交易免手续费'
      }
      break
    case 'ja_press:accept': {
      changeReputation(g, 6, '城市事件')
      const topHolding = Object.entries(g.positions)
        .sort((a, b) => b[1].qty * g.quotes[b[0]].price - a[1].qty * g.quotes[a[0]].price)[0]?.[0]
      if (topHolding) {
        const delta = roll < 0.5 ? 0.03 : -0.03
        addEffect(g, 'probe', topHolding, 1, delta)
        outcome = `专访刊出，声望 +6；重仓 ${assetById[topHolding].name} 下周引发关注波动`
      } else {
        outcome = '专访刊出，声望 +6'
      }
      break
    }
    case 'wt_rent:fix':
      g.cityBuffs.rentDeltaMonth = month
      g.cityBuffs.rentDelta = (g.cityBuffs.rentDelta ?? 0) - 500
      outcome = '修好水管，方姨乐呵着免了本月 ¥500 房租'
      break
    case 'wt_rent:argue':
      if (roll < 0.5) {
        outcome = '据理力争，本月房租维持原价'
      } else {
        g.cityBuffs.rentDeltaMonth = month
        g.cityBuffs.rentDelta = (g.cityBuffs.rentDelta ?? 0) + 300
        outcome = '没说服方姨，本月房租多交 ¥300'
      }
      break
    case 'wt_painting:buy':
      if (roll < 0.3) {
        const payout = Math.round(g.quotes.al10.price * 0.1)
        earn(g, payout)
        outcome = `竟是民国真迹！画廊当场以 ¥${payout.toLocaleString('zh-CN')} 收购`
      } else {
        outcome = '拿回去细看是仿品，权当交了学费'
      }
      break
    case 'wt_chess:play':
      convertedReward(g, 'background', growth.formerXp.chess)
      if (roll < 0.2 && !g.contacts.r01 && eligible(g, roster.find(n => n.id === 'r01')!)) {
        unlock(g, 'r01')
        outcome = '棋局得老先生赏识，结识红卡人物 顾秉诚！'
      } else {
        outcome = `与老先生对弈一盘，声望 +${reputationFromXp(growth.formerXp.chess)}`
      }
      break
    case 'zj_canteen:treat': {
      const target = roll < 0.5 ? 'cn5' : 'gl2'
      const tag = emitStreetRumor(g, '张江食堂传闻', target, 'blue', 'zj_canteen_' + pending.dayKey)
      outcome = `工程师透了句实话：${tag}`
      break
    }
    case 'zj_canteen:eat':
      outcome = `踏实吃完午饭，体力经验 +${train(g, { vitality: 2 }).vitality ?? 0}`
      break
    case 'zj_angel:invest':
      g.pendingInvestments.push({
        id: `angel_${pending.dayKey}_${g.pendingInvestments.length}`,
        name: '张江算法创业天使投资',
        amount: 50000,
        settleWeek: g.week + 12,
        multiplier: 8,
        winProb: 0.10,
        hash: cityEventHash(g.seed, 'angel', pending.dayKey, g.week),
      })
      outcome = '签下 ¥5 万天使投资协议，12 周后见分晓'
      break
    case 'zj_subway:taxi':
      outcome = '打车顺利回城，保存了精力'
      break
    case 'zj_subway:walk':
      outcome = `走回市区，体力经验 +${train(g, { vitality: 4 }).vitality ?? 0}，精力 −1`
      break
    case 'qt_tennis:match': {
      const qtNpcs = roster.filter(n => n.district === '前滩')
      const unowned = qtNpcs.filter(n => !g.contacts[n.id] && eligible(g, n))
      const known = qtNpcs.filter(n => g.contacts[n.id])
      if (unowned.length && roll < 0.75) {
        const picked = unowned[Math.floor(rng.next() * unowned.length)]
        unlock(g, picked.id)
        outcome = `三盘激战结缘，结识前滩人物 ${picked.name}`
      } else if (known.length) {
        const picked = known[Math.floor(rng.next() * known.length)]
        const before = g.favor[picked.id]
        changeFavor(g, picked.id, 1)
        outcome = `球场切磋加温，与 ${picked.name} 人情 +${g.favor[picked.id]-before}`
      } else {
        outcome = `酣畅三盘，体力经验 +${train(g, { vitality: 6 }).vitality ?? 0}`
      }
      break
    }
    case 'qt_run:join':
      g.cityBuffs.extraEnergyMonth = month
      g.energy = Math.min(maxEnergy(g), g.energy + 1)
      outcome = '加入滨江跑团，本月精力上限 +1'
      break
    case 'qt_run:solo':
      outcome = `独自完成沿江慢跑，体力经验 +${train(g, { vitality: 5 }).vitality ?? 0}`
      break
    case 'qt_museum:stay':
      const xp = train(g, { charm: 6 })
      convertedReward(g, 'background', growth.formerXp.museum)
      outcome = `听完压轴导览，魅力经验 +${xp.charm ?? 0} · 声望 +${reputationFromXp(growth.formerXp.museum)}`
      break
    default:
      break
  }

  g.pendingCityEvent = null
  refreshDerivedStats(g)
  if (g.lastStroll) {
    const note = choice.label + '（' + choice.costText + '） · ' + outcome
    g.lastStroll.summary += ' · ' + note
    const lines = g.lastStroll.lines
    if (lines) {
      lines.energy += g.energy - energyBefore
      lines.cash += g.cash - cashBefore
      ;(lines.notes ??= []).push(note)
    }
  }
  report(g, outcome)
}

/** 结算到期的天使投资等延迟城市收益 */
export function settleInvestments(g: Game) {
  if (!g.pendingInvestments.length) return
  const remaining = []
  for (const inv of g.pendingInvestments) {
    if (g.week < inv.settleWeek) {
      remaining.push(inv)
      continue
    }
    const won = sequence(inv.hash).next() < inv.winProb
    if (inv.repayNpcId) {
      const payout = Math.round(inv.amount * (won ? inv.multiplier : socialRules.poorReturn))
      earn(g, payout)
      sendMail(g, { category: 'npc', npcId: inv.repayNpcId, title: inv.name + ' · 借款归还', body: '已汇回 ¥' + payout.toLocaleString('zh-CN') })
    } else if (won) {
      const payout = inv.amount * inv.multiplier
      earn(g, payout)
      const msg = `${inv.name} 融资退出，获 ¥${payout.toLocaleString('zh-CN')}（${inv.multiplier}×回报）！`
      sendMail(g, { category: 'npc', title: '天使投资退出分红', body: msg })
      report(g, msg)
    } else {
      const msg = `${inv.name} 现金流耗尽清算，¥${inv.amount.toLocaleString('zh-CN')} 投资归零。`
      sendMail(g, { category: 'npc', title: '天使投资清算通知', body: msg })
      report(g, msg)
    }
  }
  g.pendingInvestments = remaining
}
