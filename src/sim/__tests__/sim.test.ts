import { quietLife } from '../lifeLine'
import { approach, approachChance, scheduleOf } from '../introductions'
import { stopTick } from '../outingClock'
import { startingStats, wealthFor, backgroundParts } from '../derivedStats'
import { xpCost } from '../training'
import { describe, expect, it } from 'vitest'
import { assets, sectors } from '../../content/assets'
import { cards, type ItemId } from '../../content/cards'
import { roster, npcById } from '../../content/roster'
import { origins, type OriginId } from '../../content/origins'
import { equipment, legacyPlaceToDistrict, places, statKeys } from '../../content/places'
import { macroTemplates, industryTemplates, companyTemplates } from '../../content/worldEvents'
import { createGame, reduceGame } from '../state'
import { BARS_PER_DAY, TICKS, MAX_CARDS, assetById, type Game } from '../model'
import { maxEnergy, train, eligible, commission, swapCost, financeFactor, salaryMultiplier } from '../stats'
import { strollPlace, interactNpc, visitCompany } from '../social'
import { readMail, replyMail, unlock } from '../mail'
import { eventsAt, eventDrift } from '../worldEvents'
import { forecast } from '../prices'
import { confirmStatement, nextMonth, openNextDay, tickMarket } from '../market'
import { collectOfferCard, replaceCard } from '../minigameFlow'
import { discardCard, recycleCash, useItem } from '../actions'
import { trade, buyHome, closePosition, netWorth, checkMargins } from '../trading'
import { projectBill } from '../billing'
import { loadArchive, recordGame, saveArchive, SAVE_KEY } from '../storage'

const game = (seed = 41, origin: OriginId = 'coder') => createGame({ name: '阿申', age: 25, origin, avatar: 'coder_m' }, seed)
function use(g: Game, card: ItemId, id = 'cn1', direction: 1 | -1 = 1) { g.inventory.push(card); useItem(g, g.inventory.length - 1, id, direction) }
function ticks(g: Game, count: number) {
  for (let i = 0; i < count; i++) { quietLife(g); tickMarket(g); if (g.pendingStatement) confirmStatement(g); else openNextDay(g) }
}
function store() {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) }, removeItem: (k: string) => { m.delete(k) } }
}
function resume(g: Game) {
  const port = store()
  expect(saveArchive(port, recordGame(loadArchive(), g))).toBe(true)
  const loaded = loadArchive(port).game
  expect(loaded).toBeTruthy()
  return loaded!
}
function drawFull() {
  const g = game()
  g.inventory = ['eye', 'fee', 'shield']
  g.pendingOffer = { source: 'ktv', tier: 2, offers: ['radar', 'probe'], summary: 'test' }
  collectOfferCard(g, 0)
  return g
}

describe('内容与关系完整性', () => {
  it('36位人物品阶、头像、焦点与独立被动完整', () => {
    expect(['red', 'gold', 'purple', 'blue', 'normal'].map(t => roster.filter(n => n.tier === t).length)).toEqual([2, 4, 6, 12, 12])
    expect(new Set(roster.map(n => n.passiveEffect)).size).toBe(36)
    for (const n of roster) {
      expect(n.portrait).toBe('./art/npcs/npc_' + n.id + '.png')
      expect(n.focusStats.length).toBeGreaterThan(0); expect(n.focusStats.length).toBeLessThanOrEqual(2)
      expect(places.some(p => p.name === n.district)).toBe(true)
      expect(n.encounterPlace in legacyPlaceToDistrict).toBe(true)
    }
  })
  it('52只标的均落入规范赛道并可找到联络人，主责映射双向一致', () => {
    expect(new Set(assets.map(a => a.sector))).toEqual(new Set(sectors))
    expect(assets.every(a => a.contactIds.length && a.contactIds.every(id => npcById[id]))).toBe(true)
    const issuers = roster.filter(n => n.companyAssetId)
    expect(issuers.length).toBeGreaterThan(20)
    for (const n of issuers) expect(assetById[n.companyAssetId!].contactIds).toContain(n.id)
    expect(assets.filter(a => a.category === 'alt').map(a => a.sector)).toEqual([
      ...Array(4).fill('上海房产'), ...Array(4).fill('绝版卡牌'), ...Array(4).fill('高端画作')])
  })
  it('36张卡ID唯一，30张通用按每档5张分层，6张金红专属双向映射', () => {
    expect(new Set(cards.map(c => c.id)).size).toBe(cards.length)
    expect(cards).toHaveLength(36)
    const base = cards.filter(c => !c.unlockNpcId)
    expect([1, 2, 3, 4, 5, 6].map(t => base.filter(c => c.tier === t).length)).toEqual([5, 5, 5, 5, 5, 5])
    expect(new Set(base.map(c => c.verb))).toEqual(new Set(['see', 'push', 'guard', 'save', 'boost']))
    for (const c of cards.filter(c => c.unlockNpcId)) expect(npcById[c.unlockNpcId!].unlockedCardId).toBe(c.id)
    expect(roster.filter(n => n.unlockedCardId)).toHaveLength(6)
  })
  it.each(Object.keys(origins) as OriginId[])('%s 开局属性与两位普卡熟人、欢迎邮件精确对应', origin => {
    const g = game(9, origin)
    expect(Object.keys(origins)).toHaveLength(6)
    const { minAge, maxAge, defaultAge } = origins[origin]
    for (const [age, expected] of [[0,minAge], [120,maxAge], [NaN,defaultAge]]) {
      expect(createGame({ ...g.person, age }, 9).person.age).toBe(expected)
    }
    if (origin === 'retiree') expect([minAge,maxAge,defaultAge]).toEqual([55,70,62])
    if (origin === 'prodigy') expect([minAge,maxAge,defaultAge]).toEqual([14,18,16])
    expect(resume(g).person).toEqual(g.person)
    expect(g.stats).toEqual(startingStats(origin))
    expect(Object.keys(g.contacts)).toEqual(origins[origin].contacts)
    expect(origins[origin].contacts.every(id => npcById[id].tier === 'normal')).toBe(true)
    expect(g.inbox.filter(m => m.category === 'npc' && m.choices)).toHaveLength(2)
    expect(g.energy).toBe(maxEnergy(g))
  })
  it('经验跨级累积，满级不再存留经验', () => {
    const g = game()
    train(g, { ability: 9 }); expect(g.stats.ability).toBe(42)
    train(g, { ability: xpCost(42) * 3 - 6 }); expect([g.stats.ability, g.xp.ability]).toEqual([45, 3])
    g.gatesPassed.push('ability50', 'ability75', 'ability100')
    train(g, { ability: 50000 }); expect([g.stats.ability, g.xp.ability]).toEqual([100, 0])
    expect(origins.coder.stats.ability).toBe(42)
  })
  it('五维联动费用、精力与搭话', () => {
    const g = game(), before = [commission(g), swapCost(g), financeFactor(g), maxEnergy(g), approachChance(g,npcById.n01)]
    for (const k of statKeys) g.stats[k] = 100
    expect(commission(g)).toBeLessThan(before[0]); expect(swapCost(g)).toBeLessThan(before[1])
    expect(financeFactor(g)).toBeLessThan(before[2]); expect(maxEnergy(g)).toBeGreaterThan(before[3])
    expect(approachChance(g,npcById.n01)).toBeGreaterThan(before[4])
  })
  it('红卡同时检查身价与五维，固收承销人记忆历史持仓', () => {
    const g = game(); g.cash = 4e7
    expect(eligible(g, npcById.r01)).toBe(false)
    g.stats.background = 80; expect(eligible(g, npcById.r01)).toBe(true)
    g.stats.ability = 55; trade(g, 'fi1', 'long', 1, .1); closePosition(g, 'fi1')
    expect(unlock(g, 'g04')).toBe(true)
  })
})

describe('逛逛、调研与往来邮件', () => {
  it('12件装备只可购买一次，持有加成及购买价进入账单', () => {
    expect(equipment).toHaveLength(12)
    for (const e of equipment) {
      const g = game(), before = { ...g.stats }
      g.phase = 'weekend'; g.circle = 1
      strollPlace(g, 'mall', e.id)
      expect(g.equipment).toEqual([e.id])
      for (const k of ['ability','charm','vitality'] as const) expect(g.stats[k]).toBe(before[k])
      expect(g.stats.wealth).toBe(wealthFor(netWorth(g)))
      expect(g.stats.background).toBe(Math.floor(Object.values(backgroundParts(g)).reduce((a,b) => a + b)))
      expect(g.ledger.equipment).toBe(origins.coder.cash - g.cash)
      const cash = g.cash; strollPlace(g, 'mall', e.id); expect(g.cash).toBe(cash)
    }
  })
  it('精力或现金不足、无效活动均不扣款也不推进随机流；休整场所定量恢复精力', () => {
    const g = game(), rng = g.rng
    g.phase = 'weekend'; g.circle = 1
    strollPlace(g, 'bund', 'nonexistent'); g.cash = 0; strollPlace(g, 'lujiazui', 'cfaNight')
    g.cash = 90000; g.energy = 0; strollPlace(g, 'qiantan', 'training')
    expect([g.cash, g.rng, g.ledger.services]).toEqual([90000, rng, 0])
    strollPlace(g, 'qiantan', 'privateCuisine'); expect(g.energy).toBe(2)
  })
  it.each(places)('$name 可在出没点搭话认识本城区新人并发欢迎函', place => {
    const g = game(), old = new Set(Object.keys(g.contacts))
    const n = roster.find(n=>n.district===place.name && !old.has(n.id) && ['normal','blue'].includes(n.tier) && eligible(g,n))!
    const s = scheduleOf(g,n.id)[2]
    g.rng=7; g.circle=1; g.phase='weekend'; g.tick=stopTick(0,s)
    approach(g,s.venueId,n.id)
    const id = Object.keys(g.contacts).find(id => !old.has(id))!
    expect(npcById[id].district).toBe(place.name)
    expect(g.inbox.some(m => m.npcId === id && m.choices?.length)).toBe(true)
  })
  it('公司和人物须先解锁。问情报花人情并生成圈内情报', () => {
    const g = game(), energy = g.energy, prevSignals = g.signals.length
    visitCompany(g, 'fi8'); interactNpc(g, 'b02', 0)
    expect(g.signals.length).toBe(prevSignals); expect(g.energy).toBe(energy)
    const stop = scheduleOf(g,'b02')[2]
    g.rng=7; g.circle=1; g.phase='weekend'; g.tick=stopTick(0,stop)
    approach(g,stop.venueId,'b02')
    expect(g.contacts.b02).toBe(1)
    const ability = g.stats.ability
    interactNpc(g, 'b02', 0, 'fi8')
    expect(g.stats.ability).toBe(ability); expect(g.contacts.b02).toBe(1)
    const sig = g.signals.at(-1)!
    expect(sig.source).toBe('npc'); expect(sig.sourceId).toBe('b02'); expect(sig.assetId).toBe('fi8')
    // 人情用完无法继续询问
    g.favor.b02 = 0
    const countAfterFirst = g.signals.length
    interactNpc(g, 'b02', 0, 'fi8')
    expect(g.signals.length).toBe(countAfterFirst)
    // 重新获得人情后可通过公司入口询问
    ticks(g, TICKS)
    g.energy = maxEnergy(g)
    g.favor.b02 = 1
    const countBeforeVisit = g.signals.length
    visitCompany(g, 'fi8', 0)
    expect(g.signals.length).toBe(countBeforeVisit + 1)
    expect(g.signals.at(-1)?.assetId).toBe('fi8')
  })
  it('已读与回复独立，委托收益只到账一次，旧状态可重放', () => {
    const g = game(); unlock(g, 'n02')
    const m = g.inbox.at(-1)!, old = g.cash
    readMail(g, m.id)
    const paid = reduceGame(g, { type: 'REPLY_MAIL', mailId: m.id, choiceId: 'accept' })
    expect(paid.cash).toBe(old + 1200); expect(g.cash).toBe(old)
    expect(paid.inbox.at(-1)?.reply).toBe('accept'); expect(g.inbox.at(-1)?.reply).toBeUndefined()
    replyMail(paid, m.id, 'study'); expect(paid.ledger.incidental).toBe(1200)
  })
  it('人物名片在达到门槛后可通过回复结识并注入专属牌', () => {
    const g = game()
    for (const k of statKeys) g.stats[k] = 60
    const beforeContacts = Object.keys(g.contacts).length
    use(g, 'intro')
    expect(Object.keys(g.contacts).length).toBe(beforeContacts + 1)
  })
})

describe('市场时间线', () => {
  it('220 个事件模板覆盖全部 52 标的与 14 共同因子，整局全部兑现', () => {
    const tables = [companyTemplates, industryTemplates, macroTemplates]
    expect(tables.map(group => group.length)).toEqual([180, 22, 18])
    for (const group of tables) expect(group.map(t => t.number)).toEqual(group.map((_, i) => i + 1))
    // 52/52 标的专属 Alpha 覆盖：24 股×4 + 28 非权益×3
    const alphaCounts = new Map<string, number>()
    for (const t of companyTemplates) {
      const primary = Object.keys(t.scenarios[0].moves)[0]
      expect(assetById[primary]).toBeTruthy()
      for (const s of t.scenarios) expect(Object.keys(s.moves)[0]).toBe(primary)
      alphaCounts.set(primary, (alphaCounts.get(primary) ?? 0) + 1)
    }
    expect(alphaCounts.size).toBe(52)
    for (const a of assets) expect(alphaCounts.get(a.id)).toBe(a.category === 'cn' || a.category === 'global' ? 4 : 3)
    // 宏观层严禁使用 govt 捆绑中美债
    for (const t of macroTemplates) for (const s of t.scenarios) expect(s.moves.govt).toBeUndefined()
    // 所有敞口键均合法
    const validGroups = new Set([...sectors, ...assets.map(a => a.factorSector), 'cn', 'global', 'fi', 'comm', 'alt', 'govt', 'cds', 'lowCredit', 'homes', 'collectibles'])
    for (const t of tables.flat()) for (const s of t.scenarios) {
      expect(Object.keys(s.moves).every(k => assetById[k] || validGroups.has(k))).toBe(true)
    }
    const events = Array.from({ length: 824 }, (_, i) => eventsAt(41, i)).flat()
    expect(new Set(events.map(e => [e.title,e.layer,e.triggerTick].join())).size).toBe(events.length)
    expect(new Set(events.map(e => e.layer + e.number)).size).toBe(220)
    expect(events.every(e => e.expectation.includes('实际'))).toBe(true)
    expect(new Set(events.map(e => e.session))).toEqual(new Set(['盘前', '盘中', '盘后']))
    expect(new Set(events.map(e => e.layer))).toEqual(new Set(['macro', 'industry', 'company']))
    expect(eventsAt(41, 30)).toEqual(eventsAt(41, 30)); expect(eventsAt(42, 30)).not.toEqual(eventsAt(41, 30))
  })
  it('跨资产交易日、中美债分化、上下游剪切与并购交易双方的冲击方向', () => {
    const events = Array.from({length:824}, (_,i)=>eventsAt(41,i)).flat()
    function signs(layer: 'company'|'industry'|'macro', n: number, ...ids: string[]) {
      const event = events.find(e=>e.layer === layer && e.number === n && e.variant === 0)!
      return ids.map(id=>Math.sign(eventDrift(event, assetById[id])))
    }
    // gl1-A (#49) 新品预订量双边预期差
    const bookings = events.filter(e=>e.layer === 'company' && e.number === 49)
    expect(new Set(bookings.map(e=>Math.sign(eventDrift(e,assetById.gl1))))).toEqual(new Set([-1,1]))
    // cn9-D (#36) 溢价收购引擎部门：cn9↑ gl3↓
    expect(signs('company',36,'cn9','gl3')).toEqual([1,-1])
    // IND-13 (#13) OPEC减产：油与油企↑、航运↓
    expect(signs('industry',13,'cm2','cn2','gl9','gl12')).toEqual([1,1,1,-1])
    // IND-12 (#12) 负油价库容挤压：cm2↓、浮仓gl12↑、低价原料gl4↑
    expect(signs('industry',12,'cm2','gl12','gl4')).toEqual([-1,1,1])
    // IND-04 (#4) 低成本推理突破：应用gl3/cn9↑、算力gl2/能源cn2↓
    expect(signs('industry',4,'gl3','cn9','gl2','cn2')).toEqual([1,1,-1,-1])
    // MAC-08 (#8) 美核心通胀反弹：外股、美债、黄金三杀，美元存单逆势抗跌
    expect(signs('macro',8,'gl2','fi4','cm1','fi12')).toEqual([-1,-1,-1,1])
    // MAC-09 (#9) 美通胀降温金发姑娘：外股、美债、黄金齐涨
    expect(signs('macro',9,'gl2','fi4','cm1')).toEqual([1,1,1])
    // MAC-01 (#1) 美联储预防性降息：美债fi4↑、中国30年债fi3↓（中美债分化）
    expect(signs('macro',1,'gl2','fi4','fi3','al1')).toEqual([1,1,-1,1])
    // MAC-05 (#5) 中国央行降准降息互换：非银cn10↑、铜cm3↑、沪房al1↑
    expect(signs('macro',5,'cn10','cm3','al1')).toEqual([1,1,1])
    // MAC-07 (#7) 地方隐债置换：银行cn3↑、基建材料cn12↓、期铜cm3↓
    expect(signs('macro',7,'cn3','cn12','cm3')).toEqual([1,-1,-1])
    // MAC-15 (#15) 银行流动性危机监管接管：银行cn3↓、地产债fi7↓、国债fi2↑、黄金cm1↑
    expect(signs('macro',15,'cn3','fi7','fi2','cm1')).toEqual([-1,-1,1,1])
    // MAC-16/17 (#16/#17) 上海楼市松绑 vs 房产税传闻（豪宅↓而免税书画↑）
    expect(signs('macro',16,'al1','al4','cn11','fi7')).toEqual([1,1,1,1])
    expect(signs('macro',17,'al4','cn11','al9','al12')).toEqual([-1,-1,1,1])
  })
  it('违约冲击有确切周次，承销团保函与十二周实际减记相符', () => {
    const g = game(1); g.script[0].regime = 1
    const fi = assets.filter(a => a.coupon)
    const predicted = Object.fromEntries(fi.map(a => [a.id, forecast(g, a.id, 12).defaults]))
    const actual: Record<string, number[]> = Object.fromEntries(fi.map(a => [a.id, []]))
    for (let i = 0; i < 12; i++) {
      for (const a of fi) if (g.quotes[a.id].defaultLoss || Object.keys(g.quotes[a.id].eventLosses ?? {}).length) actual[a.id].push(g.week)
      ticks(g, TICKS)
    }
    expect(actual).toEqual(predicted); expect(Object.values(actual).flat().length).toBeGreaterThan(0)
  })
})

describe('三槽手牌与按品质回收现金', () => {
  it('卡池正好 36 张（30 通用 + 6 金红专属）', () => {
    expect(cards).toHaveLength(36)
    expect(cards.filter(c => !c.unlockNpcId)).toHaveLength(30)
    expect(cards.filter(c => !!c.unlockNpcId)).toHaveLength(6)
  })
  it('选卡入空槽，不提前执行效果', () => {
    const g = game(), cash = g.cash
    g.pendingOffer = { source: 'ktv', tier: 3, offers: ['eye', 'rebate'], summary: 'test' }
    collectOfferCard(g, 1)
    expect(g.inventory).toEqual(['rebate']); expect(g.collection).toEqual(['rebate']); expect(g.cash).toBe(cash)
  })
  it('满三张强制等待，替换指定旧卡按品质返还现金，存盘恢复只返还一次', () => {
    const g = resume(drawFull()), newCard = g.pendingCard!, cashBefore = g.cash
    expect(reduceGame(g, { type: 'tick' })).toBe(g)
    replaceCard(g, 5); expect(g.pendingCard).toBe(newCard)
    replaceCard(g, 0); replaceCard(g, 0)
    expect(g.inventory).toEqual([newCard, 'fee', 'shield']); expect(g.pendingCard).toBeNull()
    expect(g.cash).toBe(cashBefore + recycleCash('eye'))
    expect(MAX_CARDS).toBe(3)
  })
  it('放弃新卡与主动弃牌均按品质返还现金', () => {
    const g = drawFull(), old = [...g.inventory], cashBefore = g.cash
    g.pendingCard = 'eye'; replaceCard(g, null)
    expect(g.inventory).toEqual(old)
    expect(g.cash).toBe(cashBefore + 6000)
    const beforeDiscard = g.cash
    discardCard(g, 1) // fee (散牌 ¥500)
    expect(g.cash).toBe(beforeDiscard + 500)
  })
})

describe('行动卡结算', () => {
  it.each([['hype', 3, 1], ['probe', 5, 1], ['probe', 5, -1], ['ignite', 5, 1], ['ignite', 5, -1]] as const)
    ('%s（方向 %i）在指定交易日逐跳兑现且不影响其他标的', (key, days, sign) => {
      const g = game(), other = game()
      if (sign < 0) trade(g, 'cn1', 'short', 1, .25)
      use(g, key, 'cn1', sign)
      expect(g.quotes.cn1.price).toBe(other.quotes.cn1.price)
      ticks(g, days * BARS_PER_DAY); ticks(other, days * BARS_PER_DAY)
      const difference = (g.quotes.cn1.price / other.quotes.cn1.price - 1) * sign
      expect(difference).toBeGreaterThan(key === 'hype' ? .02 : key === 'probe' ? .045 : .08)
      expect(g.quotes.cn2.price).toBe(other.quotes.cn2.price)
      expect(g.effects.some(e => e.id === key && e.until > g.week * TICKS + g.tick)).toBe(false)
    })
  it('联合举牌/财务造假曝光支持双向 ±35%，不能用于固收', () => {
    const g = game(), p = g.quotes.cn1.price; use(g, 'takeover', 'fi3', 1)
    expect(g.inventory).toEqual(['takeover'])
    useItem(g, 0, 'cn1', 1)
    expect(g.quotes.cn1.price / p).toBeCloseTo(1.35, 4)
    const g2 = game(), p2 = g2.quotes.cn1.price
    use(g2, 'takeover', 'cn1', -1)
    expect(g2.quotes.cn1.price / p2).toBeCloseTo(0.65, 4)
  })
  it('贵宾席位 60 日免交易费并免融券息', () => {
    const g = game(); use(g, 'vipSeat')
    trade(g, 'cn1', 'short', 1, .25)
    expect(g.ledger.fees).toBe(0)
    expect(projectBill(g).interest).toBe(0)
  })
  it('免佣只在成功建仓后扣除，免佣前的失败不消耗', () => {
    const g = game(); use(g, 'fee'); trade(g, 'al12', 'long', 1, 1)
    expect(g.perks.fee).toBeTruthy()
    const before = g.cash; trade(g, 'cn1', 'long', 1, .5)
    expect(g.cash).toBeCloseTo(before - g.positions.cn1.margin); expect(g.ledger.fees).toBe(0)
  })
  it.each([['put', .5], ['shield', .6]] as const)('%s 逐周补偿实际持仓损失，且不改变行情', (key, rate) => {
    const g = game(); trade(g, 'cn1', 'long', 1, .25); use(g, key)
    const cash = g.cash, p = g.positions.cn1, price = g.quotes.cn1.price
    g.quotes.cn1.steps = Array(TICKS).fill(-.001); ticks(g, TICKS)
    expect(g.cash - cash).toBeCloseTo((price - g.quotes.cn1.price) * p.qty * rate)
    expect(g.ledger.trading).toBeCloseTo(g.cash - cash)
  })
  it('护盘锁底在 20 日内将单日跌幅锁在 −2%', () => {
    const g = game(); trade(g, 'cn1', 'long', 1, .1); use(g, 'floor')
    const start = g.quotes.cn1.price
    g.quotes.cn1.steps = Array(TICKS).fill(-.01)
    ticks(g, BARS_PER_DAY) // 1 个交易日
    expect(g.quotes.cn1.price).toBeCloseTo(start * .98, 4)
  })
  it('旧仓已兑现的融资宽限仍按原强平线计算', () => {
    const g = game(), plain = game()
    for (const account of [g, plain]) {
      trade(account, 'cn1', 'long', 3, .25)
      const p = account.positions.cn1
      if (account === g) p.financing.push({ amount: p.interestBase, until: 6 * TICKS, relaxedMargin: p.margin })
      account.quotes.cn1.price *= .72; checkMargins(account)
    }
    expect(g.positions.cn1).toBeDefined(); expect(plain.positions.cn1).toBeUndefined()
  })
  it('强制反手对两腿免佣，保留已实现盈亏', () => {
    const g = game(); trade(g, 'cn1', 'long', 2, .25); const old = g.positions.cn1, fees = g.ledger.fees
    g.quotes.cn1.price *= 1.1; use(g, 'reverse')
    expect(g.positions.cn1.side).toBe('short'); expect(g.positions.cn1.qty).toBe(old.qty)
    expect(g.positions.cn1.margin).toBeCloseTo(g.positions.cn1.entry * old.qty)
    expect(g.ledger.fees).toBe(fees); expect(g.ledger.trading).toBeCloseTo(old.entry * .1 * old.qty)
  })
  it('时间倒流只适用于浮亏，按成本退回原始保证金与开仓费', () => {
    const g = game(), cash = g.cash; trade(g, 'cn1', 'short', 3, .5); use(g, 'rewind')
    expect(g.inventory).toEqual(['rewind']); g.quotes.cn1.price *= 1.15; useItem(g, 0, 'cn1')
    expect(g.positions.cn1).toBeUndefined(); expect(g.cash).toBeCloseTo(cash)
  })
  it('85折直接成交，半价房产不足额可重试', () => {
    const g = game(); use(g, 'discount')
    expect(g.positions.cn1.entry).toBeCloseTo(g.quotes.cn1.price * .85)
    g.cash = 2e5; use(g, 'half', 'al1'); expect(g.inventory).toEqual(['half'])
    g.cash = 2e6; useItem(g, 0, 'al1'); expect(g.homes.al1.basis).toBe(600000)
  })
  it('首付直降只在目标按揭兑现，并免交割费用', () => {
    const g = game(); g.cash = 5e5; use(g, 'down', 'al1'); buyHome(g, 'al1', true)
    expect(g.homes.al1.loan).toBeCloseTo(960000); expect(g.cash).toBeCloseTo(260000); expect(g.ledger.fees).toBe(0)
  })
  it('承销团保函抵消已安排的违约冲击并支付两倍票息', () => {
    const g = game(), other = game(); g.week = other.week = 4; trade(g, 'fi10', 'long', 1, .25)
    const coupon = projectBill(g).coupon; use(g, 'creditLine', 'fi10'); expect(projectBill(g).coupon).toBeCloseTo(2 * coupon)
    for (const account of [g, other]) { account.quotes.fi10.defaultLoss = .3; ticks(account, TICKS) }
    expect(g.quotes.fi10.price).toBeGreaterThan(other.quotes.fi10.price * 1.35)
  })
  it('茶水间传闻与单标的天眼对应实际收盘，雷达标出页签最强/最弱各2只', () => {
    const g = game(); use(g, 'gossip'); expect(g.lastClue?.returns).toHaveLength(1)
    use(g, 'eye'); const c = g.lastClue!, price = g.quotes.cn1.price
    use(g, 'radar'); expect(Object.values(g.insights).filter(s => /^(领涨|承压)/.test(s.text))).toHaveLength(4)
    for (const r of c.returns) { ticks(g, TICKS); expect(g.quotes.cn1.price / price - 1).toBeCloseTo(r, 10) }
  })
  it('周期天眼揭示余月与下周期，大佬私信无达门槛人物时改发金卡口径传闻', () => {
    const g = game(); g.stats.ability = 10; use(g, 'cycle'); expect(g.inbox.at(-1)?.body).toMatch(/当前周期.+下一周期/)
    use(g, 'letter')
    expect(g.inbox.at(-1)?.title).toContain('大佬私信')
    expect(g.signals.at(-1)?.confidence).toBe(0.9)
  })
  it('冰美式、小额分红与私募分红按 T027 数值入账', () => {
    const g = game(); g.energy = 0; use(g, 'coffee'); expect(g.energy).toBe(3)
    use(g, 'rebate'); use(g, 'dividend')
    expect(g.ledger.incidental).toBe(270000)
  })
})

describe('月末与存档边界', () => {
  it('账单收支逐项对账，已发生的转账不重复扣收，点击确认才归档', () => {
    let g = game(); const starting = g.cash
    g.phase='breakToNight'; g.circle=1
    use(g, 'rebate'); strollPlace(g, 'mall', 'suit'); g.pendingCityEvent = null; strollPlace(g, 'school', 'creditLab'); g.pendingCityEvent = null
    g.phase='trading'
    trade(g, 'cn1', 'long', 2, .25); const position = g.positions.cn1
    tickMarket(g); const realized = (g.quotes.cn1.price - position.entry) * position.qty; closePosition(g, 'cn1')
    const fees = g.ledger.fees, gear = g.ledger.equipment
    nextMonth(g)
    const b = g.pendingStatement!, sum = (o: Record<string, number>) => Object.values(o).reduce((v, n) => v + n, 0)
    expect(b.income).toEqual({ allowance: 0, salary: Math.round(origins.coder.income * salaryMultiplier(g.stats.ability, 0)), rent: 0, dividend: 0, coupon: 0, trading: realized, incidental: 20000 })
    expect(b.expenses).toMatchObject({ living: origins.coder.living, housing: origins.coder.rent, mortgage: 0, services: Math.round(1800 * (1 - 15 * .0025)), equipment: gear, poker: 0, fees })
    expect(b.expenses.interest).toBeGreaterThan(0)
    expect(b.netCashFlow).toBeCloseTo(sum(b.income) - sum(b.expenses)); expect(g.cash - starting).toBeCloseTo(b.netCashFlow)
    expect(b.netWorthChange).toBeCloseTo(netWorth(g) - g.startingWorth)
    for (const k of statKeys) expect(b.statGrowth[k]).toBe(g.stats[k] - startingStats('coder')[k])
    expect(g.bills).toHaveLength(0); expect(reduceGame(g, { type: 'tick' })).toBe(g)
    g = resume(g); confirmStatement(g); confirmStatement(g)
    expect(g.week).toBe(4); expect(g.bills).toEqual([b]); expect(g.inbox.filter(m => m.category === 'bill').map(m => m.statement)).toEqual([b])
  })
  it('旧键保留历史纪录，新键保存进度与随机序列后才清理旧档', () => {
    const port = store(), g = game()
    expect(SAVE_KEY).toBe('shanghaitan-v2-core')
    port.setItem('shanghaitan-landscape-v4', JSON.stringify({ version: 4, history: [{ id: 'v4-7', name: '申', worth: 7, title: '沪上小散' }] }))
    const loaded = loadArchive(port); expect(loaded.history).toHaveLength(1); expect(port.getItem('shanghaitan-landscape-v4')).toBeNull()
    const restored = resume(g)
    expect(restored).toEqual(g)
  })
  it('824周逐跳推进，206张账单归档，同一终局读档后所有账户数字有限', () => {
    const g = game(204, 'heir'); trade(g, 'fi12', 'long', 3, .25); trade(g, 'cm4', 'short', 2, .25)
    for (let w = 0; w < 824; w++) {
      expect(g.week).toBe(w); ticks(g, TICKS)
      expect(Object.values(g.quotes).every(q => Number.isFinite(q.price) && q.price > 0)).toBe(true)
      expect(Number.isFinite(netWorth(g))).toBe(true)
    }
    expect(g.ended).toBe(true); expect(g.bills.length).toBe(206)
    const publicMail=g.inbox.filter(m=>m.category==='market')
    const scheduled = Array.from({ length: 824 }, (_, week) => eventsAt(g.seed, week)).flat()
    expect(publicMail.flatMap(m => m.event ? [m.event.title] : []).sort()).toEqual(scheduled.map(e => e.title).sort())
    expect(publicMail.every(m=>!/下周前瞻|价格漂移|[%％]/.test(m.title+m.body))).toBe(true)
    expect(g.inbox.filter(m => m.category === 'bill')).toHaveLength(206)
    expect(JSON.stringify(g, (_k, v) => { if (typeof v === 'number' && !Number.isFinite(v)) throw Error('非有限数值'); return v })).toBeTruthy()
    expect(resume(g)).toEqual(g)
  }, 15_000)
})

describe('金卡与红卡人物专属卡', () => {
  it('家族免息支票首付减半且前 60 日免息；朵云轩鉴印重估自有画作 +20%', () => {
    const g = game(); g.cash = 1e7; use(g, 'familyCheque', 'al2')
    buyHome(g, 'al2', true)
    const h = g.homes.al2
    expect(h.loan).toBeCloseTo(assetById.al2.price * (1 - assetById.al2.down! * 0.5))
    expect(projectBill(g).mortgage).toBeCloseTo(h.principal)

    trade(g, 'al9', 'long', 1, .25)
    const beforeArt = g.quotes.al9.price
    use(g, 'authenticSeal', 'al9')
    expect(g.quotes.al9.price).toBeCloseTo(beforeArt * 1.2)
  })
  it.each([['blockDesk', 'cn1'], ['shortList', 'cn1']] as const)('%s 定向干预实际价格并兑现附加权益', (card, id) => {
    const g = game(), control = game(); use(g, card, id)
    if (card === 'blockDesk') expect(g.lastClue?.assetId).toBe(id)
    ticks(g, 2 * TICKS); ticks(control, 2 * TICKS)
    expect((g.quotes[id].price - control.quotes[id].price) * (card === 'shortList' ? -1 : 1)).toBeGreaterThan(0)
    expect(g.quotes.al3.price).toBe(control.quotes.al3.price)
  })
  it('降息预案密件披露后续宏观事件，承销团保函覆盖利息与信用保障', () => {
    const g = game(); use(g, 'policyMemo')
    const future = [0,1,2,3].flatMap(w => eventsAt(g.seed,w)).find(e => e.layer === 'macro')!
    expect(g.inbox.at(-1)?.body).toContain(future.title)
    g.week = 4; trade(g, 'fi12', 'long', 1, .25); const base = projectBill(g).coupon; use(g, 'creditLine', 'fi12')
    expect(g.insights.fi12.text).toContain('减记'); expect(projectBill(g).coupon).toBeCloseTo(2 * base)
  })
  it('全账户 20 日护盾覆盖开局继承的房产', () => {
    const g = game(7, 'heir'), cash = g.cash, price = g.quotes.al1.price
    use(g, 'shield'); g.quotes.al1.steps = Array(TICKS).fill(-.00075); ticks(g, TICKS)
    expect(g.cash - cash).toBeCloseTo(.6 * (price - g.quotes.al1.price))
    expect(g.ledger.trading).toBeGreaterThan(0)
  })
})
