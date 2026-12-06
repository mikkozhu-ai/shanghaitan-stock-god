import { finishOuting } from './outingReceipt'
import { doorReason, noteDeparture, outingSlot } from './outingClock'
import { venueById } from '../content/places'
import { recordTable } from './relationships'
import { cards, tiers, type ItemId, type Tier } from '../content/cards'
import { hostOriginKtvDiscount, hostessById, hostessesByTier, hostessTierById, type HostessTier } from '../content/hostesses'
import { npcById, roster } from '../content/roster'
import { tablePersonalityFor } from '../content/tablePersonalities'
import { createRng } from './minigames/rng'
import { decideLiarsDiceAction } from './minigames/liarsDice/ai'
import { applyAction as applyDiceAction, createLiarsDiceGame, type LiarsDiceAction } from './minigames/liarsDice/game'
import { decideMengZhaAction } from './minigames/mengZha/ai'
import { applyAction as applyMengZhaAction, createMengZhaGame, type MengZhaAction } from './minigames/mengZha/game'
import { tablePercentile } from './minigames/mengZha/rules'
import type { Card as PlayingCard } from './minigames/cards'
import { recycle } from './actions'
import { checkAchievements, grantAchievement, progressCommissions } from './bonds'
import { unlock } from './mail'
import { announce, itemById, hasPassive, passiveAmount, maxCards, report, type ActiveKtvGame, type ActiveTableGame, type Game } from './model'
import { sequence } from './rng'
import { eligible, purchasePrice, train } from './stats'
import { netWorth } from './trading'

export const PLAYER_SEAT_ID = 'player'
export const KTV_ROUNDS = 5
export const HOSTESS_ALT_UNLOCK_STREAK = 5
export const ktvRoundsForTier = (tier: HostessTier): number => hostessTierById[tier].rounds

export function isHostessAltUnlocked(g: Game, hostessId: string): boolean {
  return Boolean(g.unlockedHostessAlts?.includes(hostessId))
}

export function isHostessAltActive(g: Game, hostessId: string): boolean {
  return isHostessAltUnlocked(g, hostessId) && (g.hostessAltActive?.[hostessId] ?? true)
}

export function toggleHostessAlt(g: Game, hostessId: string): boolean {
  if (!isHostessAltUnlocked(g, hostessId)) return false
  g.hostessAltActive ??= {}
  const next = !isHostessAltActive(g, hostessId)
  g.hostessAltActive[hostessId] = next
  return true
}

/** 商K 费用按五档固定基价（500 / 1000 / 2000 / 4000 / 10000），老赵 -20%、KTV 陪侍出身 -20% */
export function ktvCost(g: Game, tier: HostessTier): number {
  let price = hostessTierById[tier].basePrice
  if (hasPassive(g, 'swapFee')) price = Math.round(price * (1 - passiveAmount(g, 'swapFee')))
  if (g.person.origin === 'host') price = Math.round(price * (1 - hostOriginKtvDiscount))
  return Math.max(100, price)
}

/** 牌局入场费 = max(¥2,000, 净资产 × 0.5%)，享受魅力折扣 */
export function tableCost(g: Game): number {
  const raw = Math.max(2000, Math.round(netWorth(g) * 0.005))
  return Math.max(500, purchasePrice(g, raw, 'wutong'))
}

/** 蒙炸开 k 家全赢的预估概率（供按钮展示风险） */
export function estimateMengZhaAllWinPct(bankerHand: readonly [PlayingCard, PlayingCard], openCount: number): number {
  const p = Math.max(0.05, Math.min(0.98, tablePercentile(bankerHand)))
  return Math.round(Math.pow(p, openCount) * 100)
}

export function startKtvSession(g: Game, tier: HostessTier, hostessId?: string): boolean {
  const reason = doorReason(g,venueById.ktvClub)
  if (reason) { announce(g,reason); return false }
  if (g.ended || g.activeMinigame || g.pendingOffer || g.pendingCard) return false
  if (g.cash < 0) { announce(g, '负债期间谢绝高消费娱乐，请先回正现金'); return false }
  if (g.ktvLeft <= 0) { announce(g, '本周商K次数已用完（周一重置）'); return false }
  if (g.energy < 2) { announce(g, '精力不足，需要 2 点'); return false }

  const picked = hostessId ? hostessById[hostessId] : undefined
  const actualTier: HostessTier = picked ? picked.tier : tier
  const fee = ktvCost(g, actualTier)
  if (g.cash < fee) { announce(g, `现金不足，需要 ¥${fee.toLocaleString('zh-CN')}`); return false }

  const pool = hostessesByTier[actualTier]
  const rng = sequence(g.rng)
  const hostess = picked ?? pool[Math.floor(rng.next() * pool.length)]
  const roundSeeds: [number, number, number, number, number] = [
    Math.floor(rng.next() * 0xffffffff) >>> 0,
    Math.floor(rng.next() * 0xffffffff) >>> 0,
    Math.floor(rng.next() * 0xffffffff) >>> 0,
    Math.floor(rng.next() * 0xffffffff) >>> 0,
    Math.floor(rng.next() * 0xffffffff) >>> 0,
  ]
  g.rng = rng.state

  noteDeparture(g)
  g.energy -= 2
  g.cash -= fee
  g.ledger.poker += fee
  g.ktvLeft--
  g.activeMinigame = { kind: 'ktv', tier: actualTier, hostessId: hostess.id, roundSeeds, fee }
  return true
}

export function startTableSession(g: Game): boolean {
  const reason = doorReason(g,venueById.cardRoom)
  if (reason) { announce(g,reason); return false }
  if (g.ended || g.activeMinigame || g.pendingOffer || g.pendingCard) return false
  if (g.cash < 0) { announce(g, '负债期间高阶牌局受限，请先回正现金'); return false }
  if (g.tableLeft <= 0) { announce(g, '本周牌局次数已用完（周一重置）'); return false }
  if (g.energy < 2) { announce(g, '精力不足，需要 2 点'); return false }
  const fee = tableCost(g)
  if (g.cash < fee) { announce(g, `现金不足，需要 ¥${fee.toLocaleString('zh-CN')}`); return false }

  const rng = sequence(g.rng)
  const shuffleIds = (arr: string[]) => {
    const copy = [...arr]
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng.next() * (i + 1))
      ;[copy[i], copy[j]] = [copy[j], copy[i]]
    }
    return copy
  }

  // 优先坐最多 4 位已结识人物，其余空位优先用梧桐区未结识人物补足，再由其他城区未结识人物补足
  const contacted = shuffleIds(Object.keys(g.contacts)).slice(0, 4)
  const need = 6 - contacted.length
  const wutongUnknown = shuffleIds(roster.filter(n => !g.contacts[n.id] && n.district === '梧桐区').map(n => n.id))
  const otherUnknown = shuffleIds(roster.filter(n => !g.contacts[n.id] && n.district !== '梧桐区').map(n => n.id))
  const extras = [...wutongUnknown, ...otherUnknown].slice(0, need)
  // 若全图鉴已结识不足 6 位未知，则用剩余已结识补齐 6 座
  const extraKnown = shuffleIds(Object.keys(g.contacts).filter(id => !contacted.includes(id)))
  const npcIds = [...contacted, ...extras, ...extraKnown].slice(0, 6)
  const seed = Math.floor(rng.next() * 0xffffffff) >>> 0
  g.rng = rng.state

  noteDeparture(g)
  g.energy -= 2
  g.cash -= fee
  g.ledger.poker += fee
  g.tableLeft--
  g.activeMinigame = { kind: 'table', seed, npcIds, fee }
  return true
}

/** 确定性重放对应档次把数（普1/蓝2/紫3/金4/红5）吹牛骰子，核验玩家胜场；非法动作序列返回 null */
export function replayKtvRounds(
  session: ActiveKtvGame,
  rounds: readonly (readonly LiarsDiceAction[])[],
): { wins: number; roundResults: boolean[] } | null {
  const totalRounds = ktvRoundsForTier(session.tier)
  if (!Array.isArray(rounds) || rounds.length !== totalRounds) return null
  const hostess = hostessById[session.hostessId]
  if (!hostess) return null
  let wins = 0
  let nextFirstId = PLAYER_SEAT_ID
  const roundResults: boolean[] = []

  for (let r = 0; r < totalRounds; r++) {
    const playerActions = rounds[r]
    if (!Array.isArray(playerActions)) return null
    const dealRng = createRng(session.roundSeeds[r])
    const aiRng = createRng((session.roundSeeds[r] ^ 0xa5a5a5a5) >>> 0)
    let state = createLiarsDiceGame({ playerIds: [PLAYER_SEAT_ID, hostess.id], firstPlayerId: nextFirstId }, dealRng)
    let cursor = 0
    let guard = 0

    while (state.status === 'playing') {
      if (++guard > 200) return null
      if (state.currentPlayerId === PLAYER_SEAT_ID) {
        if (cursor >= playerActions.length) return null
        const res = applyDiceAction(state, PLAYER_SEAT_ID, playerActions[cursor++])
        if (!res.ok) return null
        state = res.state
      } else {
        const aiAction = decideLiarsDiceAction(state, hostess.id, hostess.ai, aiRng)
        const res = applyDiceAction(state, hostess.id, aiAction)
        if (!res.ok) return null
        state = res.state
      }
    }
    if (cursor !== playerActions.length) return null
    if (state.winnerId === PLAYER_SEAT_ID) {
      wins++
      roundResults.push(true)
      nextFirstId = hostess.id
    } else {
      roundResults.push(false)
      nextFirstId = PLAYER_SEAT_ID
    }
  }

  return { wins, roundResults }
}

/** 确定性重放 1 轮蒙炸（7人，玩家坐庄），核验开家数与全赢结果；非法动作返回 null */
export function replayMengZhaRound(
  session: ActiveTableGame,
  playerActions: readonly MengZhaAction[],
): { openedCount: number; allWon: boolean; beatenNpcIds: string[]; winners: string[] } | null {
  if (!Array.isArray(playerActions) || playerActions.length === 0) return null
  const dealRng = createRng(session.seed)
  const aiRng = createRng((session.seed ^ 0x5a5a5a5a) >>> 0)
  const seats = [{ id: PLAYER_SEAT_ID }, ...session.npcIds.map(id => ({ id }))]
  let state = createMengZhaGame(
    { players: seats, bankerId: PLAYER_SEAT_ID, minBet: 1, maxBet: 5, maxRounds: 1, minOpen: 1 },
    dealRng,
  )
  let cursor = 0
  let guard = 0

  while (state.phase !== 'roundResult' && state.phase !== 'finished') {
    if (++guard > 200) return null
    if (state.currentPlayerId === PLAYER_SEAT_ID) {
      if (cursor >= playerActions.length) return null
      const res = applyMengZhaAction(state, PLAYER_SEAT_ID, playerActions[cursor++])
      if (!res.ok) return null
      state = res.state
    } else {
      const npc = npcById[state.currentPlayerId]
      const personality = tablePersonalityFor(npc?.tier ?? 'normal')
      const aiAction = decideMengZhaAction(state, state.currentPlayerId, personality, aiRng)
      const res = applyMengZhaAction(state, state.currentPlayerId, aiAction)
      if (!res.ok) return null
      state = res.state
    }
  }

  if (cursor !== playerActions.length) return null
  const lastRound = state.history[0]
  if (!lastRound || !lastRound.opened.length) return null
  const openedCount = lastRound.opened.length
  const beatenNpcIds = lastRound.opened.filter(d => d.winnerId === PLAYER_SEAT_ID).map(d => d.playerId)
  const allWon = beatenNpcIds.length === openedCount
  return { openedCount, allWon, beatenNpcIds, winners: lastRound.opened.filter(d => d.winnerId === d.playerId).map(d => d.playerId) }
}

function pickCardOffers(g: Game, tier: Tier, count: number): ItemId[] {
  const pool = cards.filter(c => c.tier === tier && (!c.unlockNpcId || g.contacts[c.unlockNpcId]))
  const rng = sequence(g.rng)
  const copy = [...pool]
  const chosen: ItemId[] = []
  while (chosen.length < count && copy.length > 0) {
    const idx = Math.floor(rng.next() * copy.length)
    chosen.push(copy.splice(idx, 1)[0].id)
  }
  g.rng = rng.state
  return chosen
}

export function resolveKtvMinigame(
  g: Game,
  rounds: readonly (readonly LiarsDiceAction[])[],
  forfeited = false,
): boolean {
  if (!g.activeMinigame || g.activeMinigame.kind !== 'ktv') {
    announce(g, '当前没有进行中的商K对局')
    return false
  }
  const session = g.activeMinigame
  let wins = 0
  let roundResults: boolean[] = []
  if (!forfeited) {
    const verified = replayKtvRounds(session, rounds)
    if (!verified) {
      announce(g, '对局记录校验未通过')
      return false
    }
    wins = verified.wins
    roundResults = verified.roundResults
  }

  // 统计该陪侍的连续胜场：满 5 连胜永久解锁限定换装立绘（认输或负场重置当前连胜）
  g.hostessStreaks ??= {}
  g.unlockedHostessAlts ??= []
  g.hostessAltActive ??= {}
  let streak = g.hostessStreaks[session.hostessId] ?? 0
  let unlockedAltHostessId: string | undefined
  if (forfeited) {
    streak = 0
  } else {
    for (const won of roundResults) {
      streak = won ? streak + 1 : 0
      if (streak >= HOSTESS_ALT_UNLOCK_STREAK && !g.unlockedHostessAlts.includes(session.hostessId)) {
        g.unlockedHostessAlts.push(session.hostessId)
        g.hostessAltActive[session.hostessId] = true
        unlockedAltHostessId = session.hostessId
      }
    }
  }
  g.hostessStreaks[session.hostessId] = streak

  const tierCfg = hostessTierById[session.tier]
  const totalRounds = tierCfg.rounds
  const rawTier = Math.min(6, wins + 1) as Tier
  let finalTier = Math.max(rawTier, tierCfg.minRewardTier) as Tier
  let floorApplied = finalTier > rawTier

  if (g.incensePity) {
    if (finalTier < 2) {
      finalTier = 2
      floorApplied = true
    }
    delete g.incensePity
  }

  // r02 陆沉舟被动：商K / 牌局的结算品质有 25% 概率再升一档
  let upgradedByR02 = false
  if (hasPassive(g, 'capitalTable') && finalTier < 6) {
    const rng = sequence(g.rng)
    if (rng.next() < passiveAmount(g, 'capitalTable')) {
      finalTier = (finalTier + 1) as Tier
      upgradedByR02 = true
    }
    g.rng = rng.state
  }

  const offers = pickCardOffers(g, finalTier, tierCfg.offerCount)
  const xp = train(g, { charm: tierCfg.xp.charm })

  const hostess = hostessById[session.hostessId]
  const summary = forfeited
    ? `提前离场（${hostess?.name ?? ''}）· 结算 ${tiers[finalTier - 1]}`
    : `商K 吹牛骰子 vs ${hostess?.name ?? ''} · 赢 ${wins}/${totalRounds} 把 → ${tiers[finalTier - 1]}`

  g.activeMinigame = null
  g.pendingOffer = {
    source: 'ktv',
    outingLines: {title:venueById.ktvClub.name, energy:-2, cash:-session.fee, experience:'魅力经验 +' + (xp.charm ?? 0)},
    tier: finalTier,
    offers,
    summary: unlockedAltHostessId ? `${summary} · 解锁限定换装！` : summary,
    upgradedByR02,
    floorApplied,
    unlockedAltHostessId,
  }

  if (finalTier >= 3) grantAchievement(g, 'ach_poker_straight')
  if (finalTier >= 4) grantAchievement(g, 'ach_poker_flush')
  checkAchievements(g)
  report(g, summary)
  return true
}

export function resolveTableMinigame(
  g: Game,
  actions: readonly MengZhaAction[],
  forfeited = false,
): boolean {
  if (!g.activeMinigame || g.activeMinigame.kind !== 'table') {
    announce(g, '当前没有进行中的牌局')
    return false
  }
  const session = g.activeMinigame
  let openedCount = 0
  let allWon = false
  let beatenNpcIds: string[] = []

  if (!forfeited) {
    const verified = replayMengZhaRound(session, actions)
    if (!verified) {
      announce(g, '牌局记录校验未通过')
      return false
    }
    openedCount = verified.openedCount
    allWon = verified.allWon
    beatenNpcIds = verified.beatenNpcIds
    recordTable(g, session.npcIds, verified.winners)
  }

  const rawTier = (allWon ? Math.min(6, Math.max(1, openedCount)) : 1) as Tier
  let finalTier = rawTier
  let floorApplied = false

  if (g.incensePity) {
    if (finalTier < 2) {
      finalTier = 2
      floorApplied = true
    }
    delete g.incensePity
  }

  // r02 陆沉舟被动：商K / 牌局的结算品质有 25% 概率再升一档
  let upgradedByR02 = false
  if (hasPassive(g, 'capitalTable') && finalTier < 6) {
    const rng = sequence(g.rng)
    if (rng.next() < passiveAmount(g, 'capitalTable')) {
      finalTier = (finalTier + 1) as Tier
      upgradedByR02 = true
    }
    g.rng = rng.state
  }

  // 牌桌结识：赢下未结识且达门槛的人物，40% 概率当场结识
  let unlockedNpcId: string | undefined
  if (beatenNpcIds.length) {
    const rng = sequence(g.rng)
    for (const id of beatenNpcIds) {
      if (g.contacts[id]) continue
      const npc = npcById[id]
      if (!npc || !eligible(g, npc)) continue
      if (rng.next() < 0.4) {
        unlock(g, id)
        if (!unlockedNpcId) unlockedNpcId = id
      }
    }
    g.rng = rng.state
  }

  const offers = pickCardOffers(g, finalTier, 2)
  const xp = train(g, { charm: 4 })

  const summary = forfeited
    ? `提前离桌 · 结算 ${tiers[finalTier - 1]}`
    : allWon
      ? `梦幻扎金花开 ${openedCount} 家全赢 → ${tiers[finalTier - 1]}`
      : `梦幻扎金花开 ${openedCount} 家未能全赢 → ${tiers[finalTier - 1]}`

  g.activeMinigame = null
  g.pendingOffer = {
    source: 'table',
    outingLines: {title:venueById.cardRoom.name, energy:-2, cash:-session.fee, experience:'魅力经验 +' + (xp.charm ?? 0),
      people:'同桌 ' + session.npcIds.map(id=>g.contacts[id] ? npcById[id].name : '一位陌生人').join('、')},
    tier: finalTier,
    offers,
    summary,
    upgradedByR02,
    floorApplied,
    unlockedNpcId,
  }

  if (allWon && openedCount >= 3) {
    progressCommissions(g, { type: 'pokerHand', tier: openedCount })
  }
  if (finalTier >= 3) grantAchievement(g, 'ach_poker_straight')
  if (finalTier >= 4) grantAchievement(g, 'ach_poker_flush')
  checkAchievements(g)
  report(g, summary)
  return true
}

export function collectOfferCard(g: Game, index: number) {
  const offer = g.pendingOffer
  if (!offer || !offer.offers[index]) return
  const id = offer.offers[index]
  if (!g.collection.includes(id)) g.collection.push(id)
  if (g.inventory.length >= maxCards(g)) {
    g.pendingCard = id
  } else {
    g.inventory.push(id)
  }
  g.pendingOffer = null
  if ((offer.outingLines || offer.outingDetail) && outingSlot(g)) {
    const v = venueById[offer.source === 'ktv' ? 'ktvClub' : 'cardRoom']
    const met = offer.unlockedNpcId ? '结识' + npcById[offer.unlockedNpcId].name : ''
    const lines = offer.outingLines
    finishOuting(g,v.districtId,v.id,lines ? {...lines, notes:[offer.summary, '获得' + itemById[id].name],
      people:[lines.people,met].filter(Boolean).join(' · ')} : [offer.summary,offer.outingDetail,itemById[id].name,met].filter(Boolean).join(' · '))
  }
  checkAchievements(g)
}

export function replaceCard(g: Game, slot: number | null) {
  if (!g.pendingCard) return
  if (slot === null) {
    recycle(g, g.pendingCard)
  } else if (g.inventory[slot]) {
    recycle(g, g.inventory[slot])
    g.inventory[slot] = g.pendingCard
  } else {
    return
  }
  g.pendingCard = null
}
