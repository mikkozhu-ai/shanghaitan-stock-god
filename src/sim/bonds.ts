import { changeFavor, recordRelationship } from './relationships'
import { socialRules } from '../content/social'
import { changeReputation, refreshDerivedStats } from './derivedStats'
import { assets } from '../content/assets'
import { findBondStory } from '../content/bonds'
import { cards } from '../content/cards'
import { commissionById, commissionTemplates } from '../content/commissions'
import { equipment, type DistrictId } from '../content/places'
import { npcById } from '../content/roster'
import { TICKS } from './calendar'
import { applyRumorFilter, rumorHash } from './intel/rumor'
import { addSignal } from './intel/signals'
import { exactReturn, nonZeroStrength, tierArrows } from './intel/truth'
import { sendMail } from './mail'
import { clock, maxCards, report, type ActiveCommission, type Game, type MailItem } from './model'
import { sequence } from './rng'
import { train } from './stats'
import { netWorth } from './trading'

/** T026 §4.3：人物亲密达到 Lv.2/3/4/5 时发送羁绊剧情来信 */
export function checkBondStories(g: Game, npcId: string) {
  const lv = g.contacts[npcId]
  if (!lv || lv < 2) return
  g.bondStoriesSent ??= []
  for (const level of [2, 3, 4, 5] as const) {
    if (lv < level) continue
    const key = `${npcId}:${level}`
    if (g.bondStoriesSent.includes(key)) continue
    const story = findBondStory(npcId, level)
    if (!story) continue
    g.bondStoriesSent.push(key)
    const n = npcById[npcId]
    sendMail(g, {
      category: 'npc',
      npcId,
      bondStoryKey: key,
      title: `${n.name} · ${story.title}`,
      body: story.body,
      choices: story.choices.map(c => ({
        id: c.id,
        label: c.label,
        effect: 'bond' as const,
        value: 0,
      })),
    })
  }
}

/** 处理羁绊剧情来信的选项回复 */
export function resolveBondMail(g: Game, mail: MailItem, choiceId: string): boolean {
  const i = g.inbox.findIndex(m => m.id === mail.id)
  if (i < 0 || g.inbox[i].reply || !mail.bondStoryKey) return false
  const [npcId, rawLv] = mail.bondStoryKey.split(':')
  const story = findBondStory(npcId, Number(rawLv))
  const choice = story?.choices.find(c => c.id === choiceId)
  if (!story || !choice) return false

  if (choice.cashDelta && choice.cashDelta < 0 && g.cash < Math.abs(choice.cashDelta)) {
    report(g, '现金不足，暂无法选择该项')
    return false
  }
  g.inbox[i] = { ...mail, reply: choice.id, read: true }
  if (choice.cashDelta) {
    g.cash += choice.cashDelta
    if (choice.cashDelta > 0) g.ledger.incidental += choice.cashDelta
    else g.ledger.services += Math.abs(choice.cashDelta)
  }
  if (choice.stat && choice.statXp) {
    train(g, { [choice.stat]: choice.statXp })
  }
  if (choice.reputation) {
    changeReputation(g, choice.reputation, '羁绊来信')
  }
  if (choice.favor) changeFavor(g, npcId, choice.favor)
  refreshDerivedStats(g)
  if (choice.flag) {
    g.storyFlags ??= {}
    g.storyFlags[choice.flag] = true
  }
  report(g, `${npcById[npcId]?.name ?? ''}：${choice.note}`)
  return true
}

/** T026 §4.3：尝试由熟识人物发布一个有时限的委托（最多同时 3 个） */
export function maybeIssueCommission(g: Game): ActiveCommission | null {
  g.commissions ??= []
  if (g.commissions.length >= 3) return null
  const activeIds = new Set(g.commissions.map(c => c.templateId))
  const candidates = commissionTemplates.filter(
    t => g.contacts[t.npcId] && !activeIds.has(t.id),
  )
  if (!candidates.length) return null
  const rng = sequence((g.seed ^ Math.imul(g.week + 5, 0x517cc1b7) ^ Math.imul(g.commissions.length + 1, 0x27d4eb2d)) >>> 0)
  const chance = g.commissions.length === 0 ? socialRules.issueChance.empty : socialRules.issueChance.active
  if (rng.next() > chance) return null

  const priority = (id: string) => g.contacts[id] === 2 && !g.relations[id]?.commission ? 0 : g.crew.includes(id) ? 1 : 2
  const best = Math.min(...candidates.map(c => priority(c.npcId)))
  const group = candidates.filter(c => priority(c.npcId) === best)
  const tpl = group[Math.floor(rng.next() * group.length)]
  const comm: ActiveCommission = {
    id: `c_${g.week}_${tpl.id}`,
    templateId: tpl.id,
    npcId: tpl.npcId,
    title: tpl.title,
    desc: tpl.desc,
    issuedWeek: g.week,
    deadlineWeek: g.week + tpl.durationWeeks,
    progress: 0,
    target: tpl.kind === 'profitableTrades' ? (tpl.targetAmount ?? 2) : 1,
    rewardLabel: tpl.reward.label,
  }
  g.commissions.push(comm)
  const n = npcById[tpl.npcId]
  sendMail(g, {
    category: 'npc',
    npcId: tpl.npcId,
    assetId: tpl.assetId,
    commissionId: comm.id,
    title: `【委托】${n.name} · ${tpl.title}`,
    body: `${tpl.desc}\n期限：${tpl.durationWeeks} 周内　奖励：${tpl.reward.label}`,
  })
  return comm
}

function grantCommissionRumor(g: Game, npcId: string, category: 'alt' | 'cn' | 'global') {
  const pool = assets.filter(a => a.category === category && !a.down)
  const target = pool[rumorHash(g.seed, npcId, g.week, 'commRumor', category) % pool.length]
  if (!target) return
  const exact = exactReturn(g, target.id, 2)
  const truthDir: 1 | -1 = exact.totalReturn >= 0 ? 1 : -1
  const truthStr = nonZeroStrength(exact.totalReturn)
  const filtered = applyRumorFilter(truthDir, truthStr, npcById[npcId]?.tier ?? 'normal', g.contacts[npcId] ?? 2, 'rumor', rumorHash(g.seed, npcId, g.week, 'comm', target.id))
  const now = clock(g)
  addSignal(g, {
    source: 'npc',
    sourceId: npcId,
    topic: 'rumor',
    assetId: target.id,
    direction: filtered.direction,
    strength: filtered.strength,
    confidence: filtered.confidence,
    from: now,
    until: now + 2 * TICKS,
    truth: truthDir,
    quote: `委托答谢风声：${target.name} 近期偏${filtered.direction > 0 ? '强' : '弱'}（${tierArrows(filtered.direction, filtered.strength)}）。`,
    timingLabel: '两周内',
  })
}

function completeCommission(g: Game, comm: ActiveCommission) {
  const tpl = commissionById[comm.templateId]
  if (!tpl) return
  const r = tpl.reward
  if (r.cash) {
    g.cash += r.cash
    g.ledger.incidental += r.cash
  }
  if (r.rentCutMonths && r.rentCutAmount) {
    g.rentDiscountMonths = (g.rentDiscountMonths ?? 0) + r.rentCutMonths
    g.rentDiscountAmount = r.rentCutAmount
  }
  changeFavor(g, comm.npcId, socialRules.commissionGain + (r.favor ?? 0))
  recordRelationship(g, comm.npcId, 'commission')
  changeReputation(g, (r.reputation ?? 0) + Number(g.outing.worn.accessory === 'pen'), '委托完成')
  if (r.cardTier) {
    const pool = cards.filter(c => c.tier === r.cardTier)
    const pick = pool[rumorHash(g.seed, comm.id, g.week, 'card', 'reward') % pool.length]
    if (pick) {
      if (!g.collection.includes(pick.id)) g.collection.push(pick.id)
      if (g.inventory.length < maxCards(g)) g.inventory.push(pick.id)
      else g.pendingCard = pick.id
    }
  }
  if (r.rumorCategory) grantCommissionRumor(g, comm.npcId, r.rumorCategory)

  g.completedCommissions = (g.completedCommissions ?? 0) + 1
  refreshDerivedStats(g)
  const n = npcById[comm.npcId]
  sendMail(g, {
    category: 'npc',
    npcId: comm.npcId,
    title: `【委托完成】${n.name} · ${comm.title}`,
    body: `谢谢你按时办妥！奖励已发放：${r.label}。`,
  })
  report(g, `委托完成 · ${comm.title}（${r.label}）`)
  checkAchievements(g)
}

export type CommissionEvent =
  | { type: 'inspectAsset'; assetId: string }
  | { type: 'stroll'; districtId: DistrictId; isWeekend: boolean }
  | { type: 'pokerHand'; tier: number }
  | { type: 'profitableClose' }
  | { type: 'tickCheck' }

/** 推进并结算当前活跃委托（含到期过期清理） */
export function progressCommissions(g: Game, ev: CommissionEvent) {
  if (!g.commissions?.length) return
  const remaining: ActiveCommission[] = []
  for (const comm of g.commissions) {
    if (g.week > comm.deadlineWeek) {
      report(g, `委托已过期 · ${comm.title}`)
      continue
    }
    const tpl = commissionById[comm.templateId]
    if (!tpl) continue
    let done = false
    if (tpl.kind === 'inspectAsset' && ev.type === 'inspectAsset' && ev.assetId === tpl.assetId) {
      comm.progress = 1
      done = true
    } else if (tpl.kind === 'holdAssetValue' && tpl.assetId) {
      const pos = g.positions[tpl.assetId]
      const val = (pos?.qty ?? Number(!!g.homes[tpl.assetId])) * (g.quotes[tpl.assetId]?.price ?? 0)
      if (val >= (tpl.targetAmount ?? 30_000)) {
        comm.progress = 1
        done = true
      }
    } else if (tpl.kind === 'visitDistrictWeekend' && ev.type === 'stroll' && ev.isWeekend && ev.districtId === tpl.districtId) {
      comm.progress = 1
      done = true
    } else if (tpl.kind === 'strollDistrict' && ev.type === 'stroll' && ev.districtId === tpl.districtId) {
      comm.progress = 1
      done = true
    } else if (tpl.kind === 'pokerStraight' && ev.type === 'pokerHand' && ev.tier >= 3) {
      comm.progress = 1
      done = true
    } else if (tpl.kind === 'profitableTrades' && ev.type === 'profitableClose') {
      comm.progress = Math.min(comm.target, comm.progress + 1)
      if (comm.progress >= comm.target) done = true
    }
    if (done) completeCommission(g, comm)
    else remaining.push(comm)
  }
  g.commissions = remaining
}

export function grantAchievement(g: Game, id: string) {
  g.achievements ??= []
  if (!g.achievements.includes(id)) g.achievements.push(id)
}

/** 检查并收录 30 项上海滩名录成就 */
export function checkAchievements(g: Game) {
  const worth = netWorth(g)
  const npcCount = Object.keys(g.contacts).length
  if (npcCount >= 10) grantAchievement(g, 'ach_meet_10')
  if (npcCount >= 12) grantAchievement(g, 'ach_meet_12')
  if (npcCount >= 24) grantAchievement(g, 'ach_meet_24')
  if (Object.values(g.contacts).some(lv => lv >= 5)) grantAchievement(g, 'ach_lv5_npc')
  if ((g.completedCommissions ?? 0) >= 1) grantAchievement(g, 'ach_commission_1')
  if ((g.completedCommissions ?? 0) >= 5) grantAchievement(g, 'ach_commission_5')
  if (g.collection.length >= 10) grantAchievement(g, 'ach_cards_10')
  if (g.collection.length >= 30) grantAchievement(g, 'ach_cards_30')
  if (Object.values(g.outing.worn).length === 3) grantAchievement(g, 'ach_set_1')
  if (g.equipment.length === equipment.length) grantAchievement(g, 'ach_set_4')
  if (Object.values(g.districtVisits ?? {}).some(v => v >= 5)) grantAchievement(g, 'ach_familiar_1')
  if ((g.seenCityEvents?.length ?? 0) >= 5) grantAchievement(g, 'ach_city_5')
  if (Object.values(g.stats).some(v => v >= 50)) grantAchievement(g, 'ach_stat_50')
  if (Object.values(g.stats).some(v => v >= 100)) grantAchievement(g, 'ach_stat_100')
  if (Object.keys(g.homes).length > 0) grantAchievement(g, 'ach_home_owner')
  if (worth >= 500_000) grantAchievement(g, 'ach_worth_500k')
  if (worth >= 1_000_000) grantAchievement(g, 'ach_worth_1m')
  if (worth >= 10_000_000) grantAchievement(g, 'ach_worth_10m')
  if (worth >= 100_000_000) grantAchievement(g, 'ach_worth_100m')
}

export function cardBackSkinsUnlocked(g: Pick<Game, 'achievements'>): number {
  return Math.floor((g.achievements?.length ?? 0) / 10)
}
