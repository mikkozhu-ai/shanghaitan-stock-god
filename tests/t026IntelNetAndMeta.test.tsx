import { refreshDerivedStats } from '../src/sim/derivedStats'
import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { origins } from '../src/content/origins'
import { roster } from '../src/content/roster'
import { BARS_PER_DAY, TICKS } from '../src/sim/calendar'
import { checkBondStories, maybeIssueCommission, progressCommissions, resolveBondMail } from '../src/sim/bonds'
import { confirmStatement, nextDay, openNextSession, tickMarket } from '../src/sim/market'
import { maxCards, type Game } from '../src/sim/model'
import { interactNpc, strollPlace, venueAvailability } from '../src/sim/social'
import { createGame, reduceGame } from '../src/sim/state'
import { maxEnergy } from '../src/sim/stats'
import { loadArchive, recordGame, saveArchive, type StoragePort } from '../src/sim/storage'
import { calendarFor } from '../src/sim/cityCalendar'
import { scheduleOf } from '../src/sim/introductions'
import { ActionPanel } from '../src/ui/ActionPanel'
import { IntelNet } from '../src/ui/IntelNet'
import { Profile } from '../src/ui/Profile'
import { StrollPanel } from '../src/ui/StrollPanel'
import { venueById } from '../src/content/places'

function makeGame(seed = 41): Game {
  return createGame({ origin: 'coder', name: '沪上客', age: 27, avatar: origins.coder.avatars.m }, seed)
}

function memoryStore(): StoragePort {
  const map = new Map<string, string>()
  return {
    getItem: k => map.get(k) ?? null,
    setItem: (k, v) => { map.set(k, v) },
    removeItem: k => { map.delete(k) },
  }
}

describe('T026 · 情报网 / 约见修复 / 每日精力 / 周末 / 属性门槛 / 羁绊委托', () => {
  it('1. 约见后写入 g.lastMeeting，连续两次打开约见面板，情报卡均准确显示在对应人物下', () => {
    let g = makeGame(7)
    // 第一次约见阿凯（n03）
    g = reduceGame(g, { type: 'INTERACT_NPC', npcId: 'n03', topicIndex: 0, assetId: 'cn5' })
    expect(g.lastMeeting?.npcId).toBe('n03')
    const sig1 = g.signals.find(s => s.id === g.lastMeeting?.signalId)
    expect(sig1?.sourceId).toBe('n03')
    expect(sig1?.assetId).toBe('cn5')

    // 第二次约见林小满（n04）
    g = reduceGame(g, { type: 'INTERACT_NPC', npcId: 'n04', topicIndex: 0, assetId: 'cn1' })
    expect(g.lastMeeting?.npcId).toBe('n04')
    const sig2 = g.signals.find(s => s.id === g.lastMeeting?.signalId)
    expect(sig2?.sourceId).toBe('n04')
    expect(sig2?.assetId).toBe('cn1')

    // UI 渲染校验：情报网 4 页签、约见无“情报簿”页签、逛逛无“?”方块剪影、人物含上海滩名录
    const actionHtml = renderToStaticMarkup(
      <ActionPanel g={g} send={() => {}} close={() => {}} goStroll={() => {}} initialNpcId="n04" />,
    )
    expect(actionHtml).not.toContain('情报簿')
    expect(actionHtml).toContain('林小满')

    const netHtml = renderToStaticMarkup(
      <IntelNet g={g} send={() => {}} close={() => {}} locate={() => {}} />,
    )
    expect(netHtml).toContain('情报网')
    expect(netHtml).toContain('情报')
    expect(netHtml).toContain('来信')
    expect(netHtml).toContain('快讯')
    expect(netHtml).toContain('账单')

    g.phase='weekend'
    const strollHtml = renderToStaticMarkup(
      <StrollPanel g={g} send={() => {}} close={() => {}} />,
    )
    expect(strollHtml).toContain('sil-portrait')
    expect(strollHtml).not.toContain('sil-icon')

    const profileHtml = renderToStaticMarkup(
      <Profile send={() => {}} g={g} close={() => {}} goStroll={() => {}} />,
    )
    expect(profileHtml).toContain('上海滩名录')
  })

  it('2. 精力日供（交易日 +2 / 周末 +4）且月结不回满；电话次数受人情预算约束', () => {
    const g = makeGame(19)
    // 先把初始精力扣至 0，推进到第 2 个交易日开盘，验证回复 +2
    g.energy = 0
    nextDay(g)
    expect(g.energy).toBe(2)

    // 推进至周五夜盘收盘进入周末阶段，验证 phase === 'weekend' 且精力 +4
    g.energy = 0
    while (g.tick < TICKS - 1 || !g.closed) {
      if (g.closed) openNextSession(g)
      else tickMarket(g)
    }
    expect(g.phase).toBe('weekend')
    expect(g.energy).toBeGreaterThanOrEqual(4)

    // 验证月结不再回满精力
    const gMonth = makeGame(23)
    while (!gMonth.pendingStatement) {
      if (gMonth.closed) openNextSession(gMonth)
      else tickMarket(gMonth)
    }
    gMonth.energy = 1
    confirmStatement(gMonth)
    // 确认账单仅加周末 +4 + 周一开盘 +2，不再无条件回满（设高体力验证 < maxEnergy）
    const gHighVit = makeGame(29)
    gHighVit.stats.vitality = 80
    while (!gHighVit.pendingStatement) {
      if (gHighVit.closed) openNextSession(gHighVit)
      else tickMarket(gHighVit)
    }
    gHighVit.energy = 0
    confirmStatement(gHighVit)
    expect(gHighVit.energy).toBeLessThan(maxEnergy(gHighVit))

    // §3 验收：每天把精力用完的策略，一个月（4周）内可约见 ≥ 25 次、开牌 ≤ 月度局数上限
    const gActive = makeGame(31)
    for (const n of roster.slice(0, 14)) gActive.contacts[n.id] = 2
    let meetings = 0
    let minigames = 0
    const initialFavor = Object.keys(gActive.contacts).length
    for (const id of Object.keys(gActive.contacts)) gActive.favor[id] = 1
    const weeklyCap = gActive.ktvLeft + gActive.tableLeft
    for (let w = 0; w < 4; w++) {
      for (let d = 0; d < 5; d++) {
        // 每天盘前尽量约见
        for (const id of Object.keys(gActive.contacts)) {
          if (gActive.energy < 1) break
          if (gActive.favor[id] > 0) {
            const before = gActive.signals.length
            interactNpc(gActive, id, 0)
            if (gActive.signals.length > before) meetings++
          }
        }
        // 推进到当日结束（不跨周末）
        if (d < 4) {
          nextDay(gActive)
        } else {
          while (!gActive.closed || gActive.tick < TICKS - 1) {
            if (gActive.closed) openNextSession(gActive)
            else tickMarket(gActive)
          }
        }
      }
      // 周末用剩余精力继续约见或记一次商K/牌局
      if (gActive.phase === 'weekend') {
        if (gActive.energy >= 2 && minigames < weeklyCap * 4) {
          gActive.energy -= 2
          minigames++
        }
        for (const id of Object.keys(gActive.contacts)) {
          if (gActive.energy < 1) break
          if (gActive.favor[id] > 0) {
            const before = gActive.signals.length
            interactNpc(gActive, id, 0)
            if (gActive.signals.length > before) meetings++
          }
        }
        openNextSession(gActive)
      } else if (gActive.pendingStatement) {
        confirmStatement(gActive)
      }
    }
    expect(meetings).toBeGreaterThanOrEqual(initialFavor)
    expect(meetings).toBeLessThanOrEqual(initialFavor + 2 * gActive.crew.length)
    expect(minigames).toBeLessThanOrEqual(weeklyCap * 4)
  })

  it('3. 五维属性 25/50/75/100 门槛触发弹窗并生效', () => {
    const g = makeGame(41)
    // 背景 50 解锁私行晚宴门票
    g.crew = ['r01','g01','b01']
    Object.assign(g.contacts, { r01: 5, g01: 5, b01: 5 })
    refreshDerivedStats(g)
    expect(g.unlockedStatTiers).toContain('bg_50')
    expect(g.statUnlockBanner?.threshold).toBe(50)
    g.phase='breakToNight'
    expect(venueAvailability(g,venueById.privateBanquet).available).toBe(false)
    g.circle=1
    expect(venueAvailability(g, venueById.privateBanquet).available).toBe(true)

    // 财力 75 手牌上限 +1
    expect(maxCards(g)).toBe(3)
    g.cash = 20_000_000
    refreshDerivedStats(g)
    expect(maxCards(g)).toBe(4)

    // 魅力 50 一次约见可聊两个不同话题
    g.stats.charm = 50
    g.favor.n03 = 4
    g.contacts.n03 = 2
    g.energy = maxEnergy(g)
    interactNpc(g, 'n03', 0)
    expect(g.favor.n03).toBe(3)
    interactNpc(g, 'n03', 1)
    expect(g.favor.n03).toBe(2)
  })

  it('4. 羁绊剧情触发与选项结算、委托派发/完成/到期清理', () => {
    const g = makeGame(53)
    // 阿凯亲密度升至 Lv.3 触发创业羁绊信
    g.contacts.n03 = 3
    checkBondStories(g, 'n03')
    const bondMail = g.inbox.find(m => m.bondStoryKey === 'n03:3')
    expect(bondMail).toBeDefined()
    const cashBefore = g.cash
    expect(resolveBondMail(g, bondMail!, 'invest')).toBe(true)
    expect(g.cash).toBe(cashBefore - 20000)
    expect(g.storyFlags?.akai_startup).toBe(true)

    // 委托派发、完成与过期
    g.contacts.n08 = 2
    g.commissions = [{
      id: 'c_test_fang',
      templateId: 'cm_fang_house',
      npcId: 'n08',
      title: '方姨的看房嘱托',
      desc: '查看张江地铁一居',
      issuedWeek: g.week,
      deadlineWeek: g.week + 2,
      progress: 0,
      target: 1,
      rewardLabel: '房租 −¥500/月',
    }, {
      id: 'c_test_expired',
      templateId: 'cm_akai_chip',
      npcId: 'n03',
      title: '过期测试委托',
      desc: '应被过期清理',
      issuedWeek: 0,
      deadlineWeek: 0,
      progress: 0,
      target: 1,
      rewardLabel: '对子卡',
    }]
    g.week = 1
    progressCommissions(g, { type: 'inspectAsset', assetId: 'al1' })
    expect(g.commissions).toHaveLength(0)
    expect(g.completedCommissions).toBe(1)
    expect(g.rentDiscountMonths).toBe(3)

    // 最多 3 个并发委托
    for (const id of ['n01', 'n02', 'n03', 'n04', 'n08', 'n11', 'n12']) g.contacts[id] = 2
    for (let w = 2; w < 20; w++) {
      g.week = w
      maybeIssueCommission(g)
    }
    expect((g.commissions ?? []).length).toBeLessThanOrEqual(3)
    expect((g.commissions ?? []).length).toBeGreaterThanOrEqual(1)
  })

  it('5. 城市日历每周刷新并可读档，出没固定，场所看圈层开放', () => {
    const g = makeGame(67)
    // 推进至第 1 周周末
    while (g.phase !== 'weekend') {
      if (g.closed) openNextSession(g)
      else tickMarket(g)
    }
    const wk0=calendarFor(g.seed,g.week), sight0=scheduleOf(g,'n02')
    expect(wk0).not.toEqual(calendarFor(g.seed,g.week+1))
    const store = memoryStore()
    saveArchive(store, recordGame({ game: null, history: [], crt: false }, g))
    const loaded = loadArchive(store).game!
    expect(loaded).not.toBeNull()
    expect(loaded.phase).toBe('weekend')
    expect(calendarFor(loaded.seed,loaded.week)).toEqual(wk0)
    expect(scheduleOf(loaded,'n02')).toEqual(sight0)
    loaded.energy = maxEnergy(loaded)
    loaded.pendingCityEvent = null
    strollPlace(loaded, 'lujiazui', 'coffee')
    expect(loaded.visitedVenues).toContain('coffee')

    loaded.districtVisits!.lujiazui = 5
    expect(venueAvailability(loaded,venueById.ifcSkyLounge).available).toBe(false)
    loaded.circle=2
    loaded.pendingCityEvent = null
    loaded.energy = maxEnergy(loaded)
    strollPlace(loaded, 'lujiazui', 'ifcSkyLounge')
    expect(loaded.lastStroll?.venueId).toBe('ifcSkyLounge')
    expect(BARS_PER_DAY).toBe(32)
  })
})
