import { quietLife } from '../src/sim/lifeLine'
import { describe, expect, it } from 'vitest'
import { cards } from '../src/content/cards'
import { hostessById, hostesses, hostessesByTier } from '../src/content/hostesses'
import { roster } from '../src/content/roster'
import { BARS_PER_DAY, TICKS } from '../src/sim/calendar'
import { TOTAL_WEEKS } from '../src/sim/macro'
import { confirmStatement, nextMonth, openNextSession, tickMarket } from '../src/sim/market'
import {
  collectOfferCard, isHostessAltActive, isHostessAltUnlocked, ktvCost, ktvRoundsForTier, PLAYER_SEAT_ID, startTableSession, tableCost,
} from '../src/sim/minigameFlow'
import { decideLiarsDiceAction } from '../src/sim/minigames/liarsDice/ai'
import { applyAction as applyDice, createLiarsDiceGame, type LiarsDiceAction } from '../src/sim/minigames/liarsDice/game'
import { decideMengZhaAction } from '../src/sim/minigames/mengZha/ai'
import { applyAction as applyMengZha, createMengZhaGame, type MengZhaAction } from '../src/sim/minigames/mengZha/game'
import { createRng } from '../src/sim/minigames/rng'
import { createGame, reduceGame } from '../src/sim/state'
import { legacyCardMap, loadArchive, mapLegacyCardId, SAVE_KEY } from '../src/sim/storage'

const makeGame = (seed = 41) => {
  const g = createGame({ name: '申城客', origin: 'coder', avatar: 'coder_m', age: 27 }, seed)
  while (!g.closed) tickMarket(g)
  return g
}

function playValidKtvRounds(g: ReturnType<typeof makeGame>): { rounds: LiarsDiceAction[][]; wins: number } {
  const session = g.activeMinigame!
  if (session.kind !== 'ktv') throw new Error('expected ktv')
  const hostess = hostessById[session.hostessId]
  const totalRounds = ktvRoundsForTier(session.tier)
  const rounds: LiarsDiceAction[][] = []
  let wins = 0
  let nextFirstId = PLAYER_SEAT_ID
  for (let r = 0; r < totalRounds; r++) {
    const dealRng = createRng(session.roundSeeds[r])
    const aiRng = createRng((session.roundSeeds[r] ^ 0xa5a5a5a5) >>> 0)
    const playerRng = createRng((session.roundSeeds[r] ^ 0x12345678) >>> 0)
    let state = createLiarsDiceGame(
      { playerIds: [PLAYER_SEAT_ID, hostess.id], firstPlayerId: nextFirstId },
      dealRng,
    )
    const log: LiarsDiceAction[] = []
    while (state.status === 'playing') {
      if (state.currentPlayerId === PLAYER_SEAT_ID) {
        const act = decideLiarsDiceAction(state, PLAYER_SEAT_ID, { bluff: 0.3, caution: 0.5 }, playerRng)
        log.push(act)
        const res = applyDice(state, PLAYER_SEAT_ID, act)
        if (!res.ok) throw new Error(res.error)
        state = res.state
      } else {
        const act = decideLiarsDiceAction(state, hostess.id, hostess.ai, aiRng)
        const res = applyDice(state, hostess.id, act)
        if (!res.ok) throw new Error(res.error)
        state = res.state
      }
    }
    if (state.winnerId === PLAYER_SEAT_ID) {
      wins++
      nextFirstId = hostess.id
    } else {
      nextFirstId = PLAYER_SEAT_ID
    }
    rounds.push(log)
  }
  return { rounds, wins }
}

describe('T027 商K（吹牛骰子）', () => {
  it('50 位陪侍按 普8/蓝10/紫12/金12/红8 分档，五档基价 500/1000/2000/4000/10000，支持直选陪侍且老赵享八折', () => {
    expect(hostesses).toHaveLength(50)
    expect([
      hostessesByTier.normal.length,
      hostessesByTier.blue.length,
      hostessesByTier.purple.length,
      hostessesByTier.gold.length,
      hostessesByTier.red.length,
    ]).toEqual([8, 10, 12, 12, 8])

    const g = makeGame(11)
    expect([
      ktvCost(g, 'normal'),
      ktvCost(g, 'blue'),
      ktvCost(g, 'purple'),
      ktvCost(g, 'gold'),
      ktvCost(g, 'red'),
    ]).toEqual([500, 1000, 2000, 4000, 10000])

    const normalFee = ktvCost(g, 'gold')
    g.contacts.n12 = 5; g.crew = ['n12']
    expect(ktvCost(g, 'gold')).toBe(normalFee * .8)
    const host = { ...g, person: { ...g.person, origin: 'host' as const } }
    expect(ktvCost({ ...host, crew: [] }, 'gold')).toBe(3200)
    expect(ktvCost(host, 'gold')).toBe(2560)

    // 直接点选红卡陪侍：按其真实档次扣费并准确入座
    g.cash = 50_000
    g.energy = 10
    const redGirl = hostessesByTier.red[0]
    const started = reduceGame(g, { type: 'START_MINIGAME', kind: 'ktv', tier: 'normal', hostessId: redGirl.id })
    expect(started.activeMinigame?.kind).toBe('ktv')
    if (started.activeMinigame?.kind === 'ktv') {
      expect(started.activeMinigame.hostessId).toBe(redGirl.id)
      expect(started.activeMinigame.tier).toBe('red')
      expect(started.activeMinigame.fee).toBe(ktvCost(g, 'red'))
    }
  })

  it('每周 2 次限制生效，普1/蓝2/紫3/金4/红5把按胜场给奖励，伪造结果被拒绝', () => {
    expect([
      ktvRoundsForTier('normal'),
      ktvRoundsForTier('blue'),
      ktvRoundsForTier('purple'),
      ktvRoundsForTier('gold'),
      ktvRoundsForTier('red'),
    ]).toEqual([1, 2, 3, 4, 5])

    let g = makeGame(2026)
    g.cash = 500_000
    g.energy = 10

    // 第 1 次：红卡 5 把 + 3 选 1，按胜场给对应档位
    g = reduceGame(g, { type: 'START_MINIGAME', kind: 'ktv', tier: 'red' })
    expect(g.ktvLeft).toBe(1)
    expect(g.activeMinigame?.kind).toBe('ktv')

    // 伪造空/不完整动作序列（非 forfeit）应被拒绝且状态不变
    const forged = reduceGame(g, { type: 'MINIGAME_RESULT', kind: 'ktv', rounds: [[], [], [], [], []] })
    expect(forged).toBe(g)
    expect(forged.activeMinigame?.kind).toBe('ktv')

    // 正常重放 5 把通过，品质严格等于 胜场 + 1
    const { rounds, wins } = playValidKtvRounds(g)
    expect(rounds).toHaveLength(5)
    g = reduceGame(g, { type: 'MINIGAME_RESULT', kind: 'ktv', rounds })
    expect(g.activeMinigame).toBeNull()
    expect(g.pendingOffer).not.toBeNull()
    expect(g.pendingOffer!.tier).toBe(wins + 1)
    expect(g.pendingOffer!.offers).toHaveLength(3) // 红卡 3 选 1
    g = reduceGame(g, { type: 'collect', index: 0 })
    expect(g.inventory).toHaveLength(1)

    // 第 2 次：普卡只玩 1 把，重放 1 把即可通过，按 0/1 胜给 1/2 档
    g = reduceGame(g, { type: 'START_MINIGAME', kind: 'ktv', tier: 'normal' })
    expect(g.ktvLeft).toBe(0)
    const normalRes = playValidKtvRounds(g)
    expect(normalRes.rounds).toHaveLength(1)
    // 传 2 把应被拒绝
    const badLen = reduceGame(g, { type: 'MINIGAME_RESULT', kind: 'ktv', rounds: [normalRes.rounds[0], normalRes.rounds[0]] })
    expect(badLen).toBe(g)
    g = reduceGame(g, { type: 'MINIGAME_RESULT', kind: 'ktv', rounds: normalRes.rounds })
    expect(g.pendingOffer!.tier).toBe(normalRes.wins + 1)
    expect(g.pendingOffer!.offers).toHaveLength(2)
    g = reduceGame(g, { type: 'collect', index: 0 })

    // 第 3 次被每周 2 次上限拒绝
    const blocked = reduceGame(g, { type: 'START_MINIGAME', kind: 'ktv', tier: 'normal' })
    expect(blocked.activeMinigame).toBeNull()
    expect(blocked.ktvLeft).toBe(0)
  })

  it('对同一位陪侍连赢 5 把永久解锁限定换装立绘，并支持原版/限定自由切换', () => {
    // 找一个能连赢 1 把的普通陪侍局，先置当前连胜为 4，再赢 1 把触发 5 连胜解锁
    let unlocked = false
    for (let seed = 1; seed <= 30 && !unlocked; seed++) {
      let g = makeGame(seed)
      g.cash = 50_000
      g.energy = 10
      const girl = hostessesByTier.normal[0]
      g.hostessStreaks = { [girl.id]: 4 }
      g = reduceGame(g, { type: 'START_MINIGAME', kind: 'ktv', tier: 'normal', hostessId: girl.id })
      const { rounds, wins } = playValidKtvRounds(g)
      if (wins === 1) {
        g = reduceGame(g, { type: 'MINIGAME_RESULT', kind: 'ktv', rounds })
        expect(isHostessAltUnlocked(g, girl.id)).toBe(true)
        expect(isHostessAltActive(g, girl.id)).toBe(true)
        expect(g.pendingOffer?.unlockedAltHostessId).toBe(girl.id)
        g = reduceGame(g, { type: 'collect', index: 0 })
        g = reduceGame(g, { type: 'TOGGLE_HOSTESS_ALT', hostessId: girl.id })
        expect(isHostessAltActive(g, girl.id)).toBe(false)
        g = reduceGame(g, { type: 'TOGGLE_HOSTESS_ALT', hostessId: girl.id })
        expect(isHostessAltActive(g, girl.id)).toBe(true)
        unlocked = true
      }
    }
    expect(unlocked).toBe(true)
  })
})

describe('T027 牌局（蒙炸 7 人，玩家坐庄）', () => {
  it('minOpen=1 生效；开 k 家全赢拿第 k 档，没全赢拿散牌；伪造动作被拒绝', () => {
    let sawAllWinTier = false
    let sawLossTier1 = false

    for (let seed = 1; seed <= 40 && (!sawAllWinTier || !sawLossTier1); seed++) {
      let g = makeGame(seed)
      g.cash = 100_000
      g.energy = 10
      expect(tableCost(g)).toBeGreaterThanOrEqual(500)
      expect(startTableSession(g)).toBe(true)
      expect(g.activeMinigame?.kind).toBe('table')

      // 伪造空动作（forfeited=false）被拒绝
      const rejected = reduceGame(g, { type: 'MINIGAME_RESULT', kind: 'table', actions: [] })
      expect(rejected).toBe(g)

      const k = (seed % 3) + 1 // 开 1 / 2 / 3 家
      // 在本地按确切 AI 性格重放
      const session = g.activeMinigame!
      if (session.kind !== 'table') throw new Error('expected table')
      const dealRng = createRng(session.seed)
      const aiRng = createRng((session.seed ^ 0x5a5a5a5a) >>> 0)
      const seats = [{ id: PLAYER_SEAT_ID }, ...session.npcIds.map(id => ({ id }))]
      let state = createMengZhaGame({ players: seats, bankerId: PLAYER_SEAT_ID, minBet: 1, maxBet: 5, maxRounds: 1, minOpen: 1 }, dealRng)
      const actions: MengZhaAction[] = []
      while (state.phase !== 'roundResult' && state.phase !== 'finished') {
        if (state.currentPlayerId === PLAYER_SEAT_ID) {
          let act: MengZhaAction
          if (state.phase === 'passing') act = { type: 'pass', card: state.players[0].hand[0] }
          else if (state.phase === 'bankerDiscard') act = { type: 'discard', card: state.players[0].hand[0] }
          else act = { type: 'open', playerIds: state.players.slice(1, 1 + k).map(p => p.id) }
          actions.push(act)
          const res = applyMengZha(state, PLAYER_SEAT_ID, act)
          if (!res.ok) throw new Error(res.error)
          state = res.state
        } else {
          const npc = roster.find(n => n.id === state.currentPlayerId)!
          const tierMap = { normal: { bluff: 0.45, caution: 0.25 }, blue: { bluff: 0.34, caution: 0.40 }, purple: { bluff: 0.24, caution: 0.56 }, gold: { bluff: 0.16, caution: 0.70 }, red: { bluff: 0.10, caution: 0.82 } }
          const act = decideMengZhaAction(state, state.currentPlayerId, tierMap[npc.tier], aiRng)
          const res = applyMengZha(state, state.currentPlayerId, act)
          if (!res.ok) throw new Error(res.error)
          state = res.state
        }
      }
      const opened = state.history[0].opened
      const allWon = opened.every(d => d.winnerId === PLAYER_SEAT_ID)
      g = reduceGame(g, { type: 'MINIGAME_RESULT', kind: 'table', actions })
      expect(g.pendingOffer).not.toBeNull()
      if (allWon) {
        expect(g.pendingOffer!.tier).toBe(k)
        if (k >= 2) sawAllWinTier = true
      } else {
        expect(g.pendingOffer!.tier).toBe(1)
        sawLossTier1 = true
      }
      collectOfferCard(g, 0)
    }
    expect(sawAllWinTier).toBe(true)
    expect(sawLossTier1).toBe(true)
  })
})

describe('T027 存档迁移（72→36 卡池 + 旧燃料折现）与无尽模式', () => {
  it('所有被删除的旧卡全部映射到合法新卡，swapFuel 按 ¥200 折现，旧牌桌直接作废', () => {
    const validIds = new Set<string>(cards.map(c => c.id))
    for (const [oldId, mapped] of Object.entries(legacyCardMap)) {
      expect(validIds.has(mapped)).toBe(true)
      expect(mapLegacyCardId(oldId)).toBe(mapped)
    }

    const g = makeGame(55)
    const cashBefore = g.cash
    const raw: Record<string, unknown> = {
      ...g,
      swapFuel: 5,
      hands: 2,
      table: { hand: [], remaining: [], offers: [] },
      inventory: ['brief', 'goldSeat', 'bankerSeat'],
      collection: ['brief', 'cloAudit', 'blackSwan', 'fortune', 'eye'],
      perks: { double: 'cn1', frugal: 'global' },
      effects: [{ id: 'northbound', assetId: 'cn1', start: 0, until: 100, rate: 0.01 }],
    }
    const store = new Map<string, string>([
      [SAVE_KEY, JSON.stringify({ version: 2, game: raw, history: [], crt: false })],
    ])
    const loaded = loadArchive({
      getItem: k => store.get(k) ?? null,
      setItem: (k, v) => { store.set(k, v) },
      removeItem: k => { store.delete(k) },
    })
    expect(loaded.game).not.toBeNull()
    const restored = loaded.game!
    expect(restored.cash).toBe(cashBefore + 1000)
    expect(restored.inventory).toEqual(['gossip', 'vipSeat', 'takeover'])
    expect(restored.collection.every(id => validIds.has(id))).toBe(true)
    expect(restored.perks.blockEntry).toBe('cn1')
    expect(restored.effects[0].id).toBe('rally')
    expect((restored as unknown as Record<string, unknown>).table).toBeUndefined()
    expect((restored as unknown as Record<string, unknown>).swapFuel).toBeUndefined()
  })

  it('默认 17 年收官后可点 CONTINUE_ENDLESS 无限推进，宏观周期、事件与读写档均正常', () => {
    let g = makeGame(77)
    expect(g.totalMonths).toBe(206)
    // 跳转到 17 年末模拟触发收官
    g.week = TOTAL_WEEKS - 1
    g.tick = TICKS - 1
    g.closed = true
    g.phase = 'statement'
    g.ended = true

    g = reduceGame(g, { type: 'CONTINUE_ENDLESS' })
    expect(g.ended).toBe(false)
    expect(g.endless).toBe(true)
    expect(g.week).toBe(TOTAL_WEEKS)
    expect(g.script.at(-1)!.start + g.script.at(-1)!.months).toBeGreaterThan(206)

    // 再推进 2 个月（8 周）进入第 18 年，校验报价、账单与读写档
    for (let m = 0; m < 2; m++) {
      while (g.pendingLifeEvent) quietLife(g)
      nextMonth(g)
      if (g.pendingStatement) confirmStatement(g)
    }
    expect(g.ended).toBe(false)
    expect(g.week).toBeGreaterThanOrEqual(TOTAL_WEEKS + 8)
    for (let i = 0; i < BARS_PER_DAY; i++) {
      if (g.closed) openNextSession(g)
      else tickMarket(g)
    }
    expect(Object.values(g.quotes).every(q => Number.isFinite(q.price) && q.price > 0)).toBe(true)

    const store = new Map<string, string>([
      [SAVE_KEY, JSON.stringify({ version: 2, game: g, history: [], crt: false })],
    ])
    const reloaded = loadArchive({
      getItem: k => store.get(k) ?? null,
      setItem: () => {},
      removeItem: () => {},
    })
    expect(reloaded.game?.endless).toBe(true)
    expect(reloaded.game?.week).toBe(g.week)
  })
})
