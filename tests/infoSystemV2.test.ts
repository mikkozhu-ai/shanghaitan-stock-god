import { describe, expect, it } from 'vitest'
import { beatOf, npcBeats } from '../src/content/beats'
import { intelTuning, type IntelTopic } from '../src/content/intelTuning'
import { roster, type NpcTier } from '../src/content/roster'
import { useItem } from '../src/sim/actions'
import { TICKS } from '../src/sim/calendar'
import { eventDigestion, eventProgress, formatNewsBody } from '../src/sim/intel/newsCopy'
import { accuracyFor, applyRumorFilter, generateNpcSignal, rumorHash } from '../src/sim/intel/rumor'
import { addSignal, settleSignals } from '../src/sim/intel/signals'
import { upcomingEvents } from '../src/sim/intel/truth'
import { confirmStatement, nextMonth, openNextSession, tickMarket } from '../src/sim/market'
import { assetById, clock, type Game } from '../src/sim/model'
import { interactNpc } from '../src/sim/social'
import { createGame } from '../src/sim/state'
import { loadArchive, saveArchive, SAVE_KEY, type StoragePort } from '../src/sim/storage'
import { eventDrift, eventsAt } from '../src/sim/worldEvents'

const create = (seed = 41) => createGame({ origin: 'coder', avatar: 'coder_m', name: '林澄', age: 29 }, seed)

function memoryStore(): StoragePort {
  const map = new Map<string, string>()
  return {
    getItem: k => map.get(k) ?? null,
    setItem: (k, v) => { map.set(k, v) },
    removeItem: k => { map.delete(k) },
  }
}

function advanceTicks(g: Game, n: number) {
  for (let i = 0; i < n; i++) {
    tickMarket(g)
    if (g.pendingStatement) confirmStatement(g)
    else if (g.closed) openNextSession(g)
  }
}

describe('信息系统 V2 核心校验（INFO_SYSTEM_V2.md §7）', () => {
  it('1. 固定 seed 下模拟 10 万次传闻，各品级方向准确率与 §3.3 公式误差不超过 ±2%', () => {
    const tiers: NpcTier[] = ['normal', 'blue', 'purple', 'gold', 'red']
    const topics: IntelTopic[] = ['fundamental', 'rumor', 'risk']
    const trials = 100_000
    const baseSeed = 20260401

    for (const tier of tiers) {
      const intimacy = tier === 'red' ? 3 : 2
      const topic = topics[tiers.indexOf(tier) % topics.length]
      const expected = accuracyFor(tier, intimacy, topic)
      let hits = 0
      for (let i = 0; i < trials; i++) {
        const truthDir: 1 | -1 = i % 2 === 0 ? 1 : -1
        const h = rumorHash(baseSeed, `npc_${tier}`, i, topic, 'cn1')
        const out = applyRumorFilter(truthDir, 2, tier, intimacy, topic, h)
        if (out.direction === truthDir) hits++
      }
      const empirical = hits / trials
      expect(Math.abs(empirical - expected)).toBeLessThanOrEqual(0.02)
    }
  })

  it('2. 人物情报里永远不会出现圈子以外的标的（全部 36 位人物 × 三大话题）', () => {
    const g = create(88)
    for (const npc of roster) {
      const beat = beatOf(npc.id)
      expect(beat.length).toBeGreaterThan(0)
      expect(npcBeats[npc.id]).toEqual(beat)
      g.contacts[npc.id] = 5
      // 在圈子首标的上建仓，覆盖 risk 话题
      const firstId = beat[0]
      if (!assetById[firstId].down) {
        g.positions[firstId] = {
          side: 'long',
          qty: 10,
          entry: g.quotes[firstId].price,
          margin: g.quotes[firstId].price * 10,
          interestBase: 0,
          openingFees: 0,
          financing: [],
        }
      } else {
        g.homes[firstId] = { basis: g.quotes[firstId].price, loan: 0, principal: 0 }
      }
      for (const topic of ['fundamental', 'rumor', 'risk'] as const) {
        // 即使故意传入圈外标的，也会被限制在圈子内
        const outside = beat.includes('cm4') ? 'cn1' : 'cm4'
        const { signal } = generateNpcSignal(g, npc.id, topic, outside)
        expect(beat).toContain(signal.assetId)
      }
    }
  })

  it('3. 读档后，同一次约见得到的情报完全相同（hash 确定性，防读档刷）', () => {
    const g = create(107)
    g.contacts.n03 = 2
    g.energy = 8
    const store = memoryStore()
    saveArchive(store, { game: g, history: [], crt: false })

    const restoredA = loadArchive(store).game!
    const restoredB = loadArchive(store).game!
    interactNpc(restoredA, 'n03', 0, 'cn5')
    interactNpc(restoredB, 'n03', 0, 'cn5')

    const sigA = restoredA.signals.at(-1)!
    const sigB = restoredB.signals.at(-1)!
    expect(sigA.assetId).toBe('cn5')
    expect(sigA.direction).toBe(sigB.direction)
    expect(sigA.strength).toBe(sigB.strength)
    expect(sigA.confidence).toBe(sigB.confidence)
    expect(sigA.quote).toBe(sigB.quote)
    expect(sigA.truth).toBe(sigB.truth)
  })

  it('4. “风平浪静”只会在圈子 2 周内确实没有事件时出现', () => {
    const g = create(41)
    // b08 郑浩然圈子只有 cm4（比特币），方便在 80 周内同时观测到“有事件”和“无事件”两类周
    g.contacts.b08 = 2
    let sawCalm = false
    let sawEvent = false

    for (let w = 0; w < 80; w++) {
      g.week = w
      g.tick = 0
      g.closed = false
      const beat = beatOf('b08')
      const truthHits = upcomingEvents(g, beat, intelTuning.topicWindows.rumor)
      const { signal } = generateNpcSignal(g, 'b08', 'rumor')
      if (truthHits.length === 0) {
        expect(signal.calm).toBe(true)
        expect(signal.direction).toBe(0)
        expect(signal.confidence).toBe(1)
        sawCalm = true
      } else {
        expect(signal.calm).toBeUndefined()
        expect(signal.direction === 1 || signal.direction === -1).toBe(true)
        sawEvent = true
      }
      if (sawCalm && sawEvent) break
    }
    expect(sawCalm).toBe(true)
    expect(sawEvent).toBe(true)
  })

  it('5. 道具卡给出的数字与实际走势完全一致（不受后续用卡影响时）', () => {
    const g = create(55)
    g.inventory = ['eye', 'gossip', 'radar']
    const startPrice = g.quotes.cn5.price

    // 使用单标的天眼（顺子）：精确百分比 + 4 周路径
    useItem(g, 0, 'cn5')
    const eyeSig = g.signals.find(s => s.source === 'card' && s.sourceId === 'eye' && s.assetId === 'cn5')!
    expect(eyeSig).toBeDefined()
    expect(eyeSig.confidence).toBe(1)
    expect(typeof eyeSig.precise).toBe('number')
    expect(eyeSig.actualPath!.length).toBeGreaterThan(1)

    // 推进至该信号正好到期，核对实际收益率与 precise 精确一致
    const ticksToRun = eyeSig.until - clock(g)
    advanceTicks(g, ticksToRun)
    const realized = g.quotes.cn5.price / startPrice - 1
    expect(realized).toBeCloseTo(eyeSig.precise!, 10)
    expect(eyeSig.result).toBe('hit')
  })

  it('6. 新闻节奏比例在余波结束时等于 100%（含单标的与事件级汇总）', () => {
    const g = create(41)
    const events = Array.from({ length: 24 }, (_, w) => eventsAt(41, w)).flat()
    const macro = events.find(e => e.layer === 'macro')!
    const industry = events.find(e => e.layer === 'industry')!
    const company = events.find(e => e.layer === 'company')!

    for (const e of [macro, industry, company]) {
      const startDig = eventDigestion(e, e.triggerTick)
      expect(startDig.progress).toBeGreaterThanOrEqual(0)
      expect(startDig.progress).toBeLessThan(1)
      expect(startDig.finished).toBe(false)

      // 到达事件余波结束时刻，整体进度必须精确为 1（100%）
      const endDig = eventDigestion(e, startDig.endTick)
      expect(endDig.progress).toBe(1)
      expect(endDig.remainingDays).toBe(0)
      expect(endDig.finished).toBe(true)
      expect(formatNewsBody(e, startDig.endTick)).toContain('已充分反映')
      expect(formatNewsBody(e, e.triggerTick)).not.toMatch(/[%％]/)

      // 每个受影响标的在其各自 endTick 时进度也为 100%
      const sampleAsset = assetById[e.assetId ?? Object.keys(g.quotes).find(id => eventDrift(e, assetById[id]) !== 0)!]
      const aStart = eventProgress(e, sampleAsset, e.triggerTick)
      const aEnd = eventProgress(e, sampleAsset, aStart.endTick)
      expect(aEnd.progress).toBe(1)
      expect(aEnd.finished).toBe(true)
    }
  })

  it('7. 复盘判定覆盖说中、说错、持平三种情况，未按情报开仓时亲密与人情均不变', () => {
    // 7a. 说中（+5% 涨，方向 +1）→ hit，npcRecord 1/1，亲密度 +1，生成复盘信
    const gHit = create(77)
    gHit.contacts.n03 = 2
    const now = clock(gHit)
    const basePrice = gHit.quotes.cn5.price
    const hitSig = addSignal(gHit, {
      source: 'npc',
      sourceId: 'n03',
      topic: 'rumor',
      assetId: 'cn5',
      direction: 1,
      strength: 2,
      confidence: 0.66,
      from: now,
      until: now + 10,
      truth: 1,
      timingLabel: '两周内',
    })
    gHit.quotes.cn5.price = basePrice * 1.05
    settleSignals(gHit, now + 10)
    expect(hitSig.result).toBe('hit')
    expect(gHit.npcRecord.n03).toEqual({ hit: 1, total: 1 })
    expect(gHit.contacts.n03).toBe(2)
    expect(gHit.favor.n03).toBe(1)
    expect(gHit.inbox.at(-1)?.title).toBe('阿凯 · 复盘')
    expect(gHit.inbox.at(-1)?.body).toContain('✓ 说中了')

    // 7b. 说错（-5% 跌，方向 +1）→ miss，npcRecord 0/1，亲密度不变
    const gMiss = create(77)
    gMiss.contacts.n03 = 2
    const missSig = addSignal(gMiss, {
      source: 'npc',
      sourceId: 'n03',
      topic: 'rumor',
      assetId: 'cn5',
      direction: 1,
      strength: 2,
      confidence: 0.66,
      from: now,
      until: now + 10,
      truth: -1,
      timingLabel: '两周内',
    })
    gMiss.quotes.cn5.price = basePrice * 0.95
    settleSignals(gMiss, now + 10)
    expect(missSig.result).toBe('miss')
    expect(gMiss.npcRecord.n03).toEqual({ hit: 0, total: 1 })
    expect(gMiss.contacts.n03).toBe(2)
    expect(gMiss.inbox.at(-1)?.body).toContain('✗ 说错了')

    // 7c. 持平（+0.3%，|actual| < 0.8%）→ flat，不计入 npcRecord 分母，亲密度不变
    const gFlat = create(77)
    gFlat.contacts.n03 = 5
    const flatSig = addSignal(gFlat, {
      source: 'npc',
      sourceId: 'n03',
      topic: 'rumor',
      assetId: 'cn5',
      direction: 1,
      strength: 1,
      confidence: 0.75,
      from: now,
      until: now + 10,
      truth: 1,
      timingLabel: '两周内',
    })
    gFlat.quotes.cn5.price = basePrice * 1.003
    settleSignals(gFlat, now + 10)
    expect(flatSig.result).toBe('flat')
    expect(gFlat.npcRecord.n03).toEqual({ hit: 0, total: 0 })
    expect(gFlat.contacts.n03).toBe(5)
    expect(gFlat.inbox.at(-1)?.body).toContain('◆ 持平')
  })

  it('宏观月报只报过去与进行中，旧档 insights 正确迁移为 card Signal', () => {
    const g = create(41)
    nextMonth(g)
    const stmt = g.pendingStatement!
    expect(stmt.macroReport).toBeDefined()
    const mr = stmt.macroReport!
    expect(mr.feature.length).toBeGreaterThan(5)
    // 第 1 个月结束时，history 仅含当前进行中的 1 个周期，绝不透露未来周期
    expect(mr.history).toHaveLength(1)
    expect(mr.history[0].ongoing).toBe(true)
    expect(mr.history[0].months).toBe(1)

    // 旧档迁移测试：删除 signals / npcRecord / npcCooldown 并写入旧 insights
    const legacyGame = create(91)
    legacyGame.insights.cn1 = { until: clock(legacyGame) + TICKS * 2, text: '看涨 +3.50%' }
    const raw = JSON.stringify({
      version: 2,
      game: { ...legacyGame, signals: undefined, npcRecord: undefined, npcCooldown: undefined },
      history: [],
      crt: false,
    })
    const restored = loadArchive({ getItem: k => (k === SAVE_KEY ? raw : null), setItem() {}, removeItem() {} }).game!
    expect(restored).not.toBeNull()
    expect(restored.npcRecord).toEqual({})
    expect(restored).not.toHaveProperty('npcCooldown')
    const migrated = restored.signals.find(s => s.assetId === 'cn1' && s.source === 'card')
    expect(migrated).toBeDefined()
    expect(migrated!.direction).toBe(1)
    expect(migrated!.confidence).toBe(1)
  })
})
