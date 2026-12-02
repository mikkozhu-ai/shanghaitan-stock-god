import { describe, expect, it } from 'vitest'
import { assets, sectors } from '../../content/assets'
import { cards, type ItemId } from '../../content/cards'
import { roster, npcById } from '../../content/roster'
import { origins, type OriginId } from '../../content/origins'
import { equipment, places, services, statKeys } from '../../content/places'
import { macroTemplates, industryTemplates, companyTemplates } from '../../content/worldEvents'
import { createGame, reduceGame } from '../state'
import { TICKS, MAX_CARDS, assetById, type Game } from '../model'
import { maxEnergy, train, eligible, commission, swapCost, financeFactor, encounterChance, clueChance } from '../stats'
import { strollPlace, interactNpc, visitCompany } from '../social'
import { readMail, replyMail, unlock } from '../mail'
import { eventsAt, eventDrift } from '../worldEvents'
import { forecast, weekPlan } from '../prices'
import { confirmStatement, nextMonth, openNextDay, tickMarket } from '../market'
import { collect, startHand, swap, reveal, replaceCard, rewardPool, evaluateHand } from '../poker'
import { discardCard, useItem } from '../actions'
import { trade, buyHome, closePosition, netWorth, checkMargins } from '../trading'
import { projectBill } from '../billing'
import { loadArchive, recordGame, saveArchive, SAVE_KEY } from '../storage'

const game = (seed = 41, origin: OriginId = 'coder') => createGame({ name: '阿申', age: 25, origin, avatar: 'coder' }, seed)
function use(g: Game, card: ItemId, id = 'cn1') { g.inventory.push(card); useItem(g, g.inventory.length - 1, id) }
function ticks(g: Game, count: number) {
  for (let i = 0; i < count; i++) { tickMarket(g); if (g.pendingStatement) confirmStatement(g); else openNextDay(g) }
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
  g.inventory = ['eye', 'fee', 'shield']; startHand(g); reveal(g); collect(g, 0)
  return g
}

describe('内容与关系完整性', () => {
  it('36位人物品阶、头像、焦点与独立被动完整', () => {
    expect(['red', 'gold', 'purple', 'blue', 'normal'].map(t => roster.filter(n => n.tier === t).length)).toEqual([2, 4, 6, 12, 12])
    expect(new Set(roster.map(n => n.passiveEffect)).size).toBe(36)
    for (const n of roster) {
      expect(n.portrait).toBe('./art/npcs/npc_' + n.id + '.png')
      expect(n.focusStats.length).toBeGreaterThan(0); expect(n.focusStats.length).toBeLessThanOrEqual(2)
      expect(places.some(p => p.id === n.encounterPlace)).toBe(true)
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
  it('54张卡ID唯一，36张基础按6/7/7/7/5/4分层，18张联名双向映射', () => {
    expect(new Set(cards.map(c => c.id)).size).toBe(54)
    expect(cards).toHaveLength(54)
    const base = cards.filter(c => !c.unlockNpcId)
    expect([1, 2, 3, 4, 5, 6].map(t => base.filter(c => c.tier === t).length)).toEqual([6, 7, 7, 7, 5, 4])
    expect(new Set(base.map(c => c.family))).toEqual(new Set(['insight', 'rule', 'social', 'market']))
    for (const c of cards.filter(c => c.unlockNpcId)) expect(npcById[c.unlockNpcId!].unlockedCardId).toBe(c.id)
    expect(roster.filter(n => n.unlockedCardId)).toHaveLength(18)
  })
  it.each(Object.keys(origins) as OriginId[])('%s 开局属性与两位普卡熟人、欢迎邮件精确对应', origin => {
    const g = game(9, origin)
    expect(g.stats).toEqual(origins[origin].stats)
    expect(Object.keys(g.contacts)).toEqual(origins[origin].contacts)
    expect(origins[origin].contacts.every(id => npcById[id].tier === 'normal')).toBe(true)
    expect(g.inbox.filter(m => m.category === 'npc' && m.choices)).toHaveLength(2)
    expect(g.energy).toBe(10 + Math.floor(g.stats.vitality / 10) + (g.contacts.n04 ? 1 : 0))
  })
  it('经验跨级累积，满级不再存留经验', () => {
    const g = game()
    train(g, { ability: 9 }); expect(g.stats.ability).toBe(42)
    train(g, { ability: 24 }); expect([g.stats.ability, g.xp.ability]).toEqual([45, 3])
    train(g, { ability: 5000 }); expect([g.stats.ability, g.xp.ability]).toEqual([100, 0])
    expect(origins.coder.stats.ability).toBe(42)
  })
  it('五维联动费用、精力、偶遇与调研成功率', () => {
    const g = game(), before = [commission(g), swapCost(g), financeFactor(g), maxEnergy(g), encounterChance(g), clueChance(g)]
    for (const k of statKeys) g.stats[k] = 100
    expect(commission(g)).toBeLessThan(before[0]); expect(swapCost(g)).toBeLessThan(before[1])
    expect(financeFactor(g)).toBeLessThan(before[2]); expect(maxEnergy(g)).toBeGreaterThan(before[3])
    expect(encounterChance(g)).toBeGreaterThan(before[4]); expect(clueChance(g)).toBeGreaterThan(before[5])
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
      strollPlace(g, 'mall', e.id)
      expect(g.equipment).toEqual([e.id])
      for (const k of statKeys) expect(g.stats[k]).toBe(before[k] + (e.bonus[k] ?? 0))
      expect(g.ledger.equipment).toBe(origins.coder.cash - g.cash)
      const cash = g.cash; strollPlace(g, 'mall', e.id); expect(g.cash).toBe(cash)
    }
  })
  it('精力或现金不足、错误场所均不扣款也不推进随机流', () => {
    const g = game(), rng = g.rng
    strollPlace(g, 'tea', 'watch'); g.cash = 0; strollPlace(g, 'school', 'creditLab')
    g.cash = 90000; g.energy = 0; strollPlace(g, 'gym', 'training')
    expect([g.cash, g.rng, g.ledger.services]).toEqual([90000, rng, 0])
    strollPlace(g, 'tea', 'meal'); expect(g.energy).toBe(maxEnergy(g))
  })
  it.each(places)('$name 可通过一次合法服务偶遇本场所新人并发欢迎函', place => {
    const g = game(), old = new Set(Object.keys(g.contacts)), activity = services.find(s => s.placeId === place.id)!
    for (let i = 0; i < 60 && Object.keys(g.contacts).length === old.size; i++) {
      g.energy = maxEnergy(g); strollPlace(g, place.id, activity.id)
    }
    const id = Object.keys(g.contacts).find(id => !old.has(id))!
    expect(npcById[id].encounterPlace).toBe(place.id)
    expect(g.inbox.some(m => m.npcId === id && m.choices?.length)).toBe(true)
  })
  it('公司和人物须先解锁。两种互动都增长属性并兑现同一份预测', () => {
    const g = game(), energy = g.energy, previous = g.lastClue
    visitCompany(g, 'fi12'); interactNpc(g, 'b02', 1)
    expect(g.lastClue).toEqual(previous); expect(g.energy).toBe(energy)
    for (let i = 0; i < 200 && !g.contacts.b02; i++) { g.energy = maxEnergy(g); strollPlace(g, 'cafe', 'coffee') }
    expect(g.contacts.b02).toBe(1)
    const ability = g.stats.ability
    interactNpc(g, 'b02', 1); visitCompany(g, 'fi12')
    expect(g.stats.ability).toBeGreaterThan(ability); expect(g.contacts.b02).toBeGreaterThanOrEqual(3)
    const c = g.lastClue!, price = g.quotes.fi12.price
    expect(c.assetId).toBe('fi12'); expect(g.inbox.at(-1)?.clue).toEqual(c)
    ticks(g, c.returns.length * TICKS)
    expect(g.quotes.fi12.price / price - 1).toBeCloseTo(c.returns.at(-1)!, 10)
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
    use(g, 'intro')
    const m = g.inbox.at(-1)!
    expect(m.choices?.some(c => c.id === 'meet')).toBe(true)
    replyMail(g, m.id, 'meet'); expect(g.contacts[m.npcId!]).toBe(1)
    expect(rewardPool(g).every(c => !c.unlockNpcId || g.contacts[c.unlockNpcId])).toBe(true)
  })
})

describe('市场时间线', () => {
  it('模板满足规格，整局生成超过500个不重复的可兑现事件', () => {
    expect(macroTemplates.length).toBeGreaterThanOrEqual(30); expect(industryTemplates.length).toBeGreaterThanOrEqual(35)
    expect(companyTemplates.length).toBeGreaterThanOrEqual(20)
    const events = Array.from({ length: 824 }, (_, i) => eventsAt(41, i)).flat()
    expect(new Set(events.map(e => e.title)).size).toBe(events.length)
    expect(events.length).toBeGreaterThan(500)
    expect(new Set(events.map(e => e.layer))).toEqual(new Set(['macro', 'industry', 'company']))
    expect(eventsAt(41, 30)).toEqual(eventsAt(41, 30)); expect(eventsAt(42, 30)).not.toEqual(eventsAt(41, 30))
  })
  it.each(['macro', 'industry', 'company'] as const)('%s 按范围注入逐跳价格，并附带市场邮件', layer => {
    const g = game(), w = layer === 'industry' ? 1 : 0
    ticks(g, w * TICKS)
    const e = eventsAt(g.seed, w).find(e => e.layer === layer)!
    let affected = 0
    for (const a of assets) {
      const q = g.quotes[a.id]
      const without = weekPlan(g, a, w, q.price, eventsAt(g.seed, w).filter(x => x.layer !== layer))
      const expected = eventDrift(e, a) / TICKS
      expect(q.steps[0] - without.steps[0]).toBeCloseTo(expected, 10)
      if (expected) affected++
    }
    expect(affected).toBe(layer === 'macro' ? 52 : layer === 'company' ? 1 : assets.filter(a => a.sector === e.sector).length)
    expect(g.inbox.some(m => m.title === e.title && m.category === 'market' && !m.read)).toBe(true)
  })
  it('违约冲击有确切周次，CLO雷达与十二周实际减记逐只相符', () => {
    const g = game(1); g.script[0].regime = 1
    use(g, 'clo')
    const fi = assets.filter(a => a.coupon)
    const predicted = Object.fromEntries(fi.map(a => [a.id, forecast(g, a.id, 12).defaults]))
    expect(fi.every(a => g.quotes[a.id].insight.includes('减记'))).toBe(true)
    const actual: Record<string, number[]> = Object.fromEntries(fi.map(a => [a.id, []]))
    for (let i = 0; i < 12; i++) {
      for (const a of fi) if (g.quotes[a.id].defaultLoss) actual[a.id].push(g.week)
      ticks(g, TICKS)
    }
    expect(actual).toEqual(predicted); expect(Object.values(actual).flat().length).toBeGreaterThan(0)
  })
})

describe('牌桌与三槽回收', () => {
  it('已结识人物才进入奖池，全部解锁正好54张', () => {
    const g = game(); expect(rewardPool(g)).toHaveLength(36)
    unlock(g, 'b02'); expect(rewardPool(g).map(c => c.id)).toContain('cloAudit')
    expect(rewardPool(g)).toHaveLength(37)
    for (const n of roster) g.contacts[n.id] = 1
    expect(rewardPool(g)).toHaveLength(54)
  })
  it('三选一入空槽，不提前执行效果', () => {
    const g = game(); startHand(g); reveal(g)
    const t = g.table!, card = t.offers[1], cash = g.cash
    expect(new Set(t.offers).size).toBe(3)
    expect(t.offers.every(id => cards.find(c => c.id === id)?.tier === evaluateHand(t.hand).tier)).toBe(true)
    collect(g, 1); expect(g.inventory).toEqual([card]); expect(g.collection).toEqual([card]); expect(g.cash).toBe(cash)
  })
  it('满三张强制等待，替换指定旧卡，存盘恢复也只返还一次', () => {
    const g = resume(drawFull()), newCard = g.pendingCard!, energy = g.energy
    expect(reduceGame(g, { type: 'tick' })).toBe(g)
    replaceCard(g, 5); expect(g.pendingCard).toBe(newCard)
    replaceCard(g, 0); replaceCard(g, 0)
    expect(g.inventory).toEqual([newCard, 'fee', 'shield']); expect(g.pendingCard).toBeNull()
    expect(g.swapFuel).toBe(1); expect(g.energy).toBe(energy + 2); expect(MAX_CARDS).toBe(3)
  })
  it('放弃新卡回收燃料，稀有返还精力且永不超过上限', () => {
    const g = drawFull(), old = [...g.inventory]
    g.pendingCard = 'eye'; g.energy = maxEnergy(g) - 1; replaceCard(g, null)
    expect(g.swapFuel).toBe(1); expect(g.inventory).toEqual(old); expect(g.energy).toBe(maxEnergy(g))
  })
  it('主动弃牌按品阶回复，燃料可在零现金时增加一次免费换牌', () => {
    const g = game(); g.inventory = ['fee', 'eye']; g.energy = 4
    discardCard(g, 0); expect(g.energy).toBe(4); discardCard(g, 0); expect(g.energy).toBe(6)
    g.cash = 0; startHand(g); const old = g.table!.hand[0]
    swap(g, 0); expect(g.swapFuel).toBe(1); expect(g.cash).toBe(0); expect(g.table!.hand[0]).not.toEqual(old)
  })
  it('顺风牌运在两局的初始手牌和换牌后均保底，再开桌即耗尽', () => {
    const g = game(); use(g, 'luck')
    for (let i = 0; i < 2; i++) {
      startHand(g); expect(evaluateHand(g.table!.hand).tier).toBeGreaterThanOrEqual(2)
      const cash = g.cash; swap(g, 1); expect(g.cash).toBe(cash)
      expect(evaluateHand(g.table!.hand).tier).toBeGreaterThanOrEqual(2); reveal(g); collect(g, 0)
    }
    startHand(g); expect(g.table!.lucky).toBe(false); expect(g.table!.freeSwaps).toBe(0)
  })
})

describe('行动卡结算', () => {
  it.each([['probe', 2, 1], ['chill', 2, -1], ['ignite', 2, 1], ['snipe', 2, -1], ['rally', 3, 1]] as const)
    ('%s 在指定周数逐跳兑现且不影响其他标的', (key, duration, sign) => {
      const g = game(), other = game()
      if (sign < 0) trade(g, 'cn1', 'short', 1, .25)
      use(g, key)
      expect(g.quotes.cn1.price).toBe(other.quotes.cn1.price)
      ticks(g, duration * TICKS); ticks(other, duration * TICKS)
      const difference = (g.quotes.cn1.price / other.quotes.cn1.price - 1) * sign
      expect(difference).toBeGreaterThan(key === 'rally' ? .16 : key === 'probe' || key === 'chill' ? .035 : .08)
      expect(g.quotes.cn2.price).toBe(other.quotes.cn2.price)
      expect(g.effects.some(e => e.id === key)).toBe(false)
    })
  it('联合举牌即刻拉升30%至45%，不能用于固收', () => {
    const g = game(), p = g.quotes.cn1.price; use(g, 'takeover', 'fi3')
    expect(g.inventory).toEqual(['takeover']); useItem(g, 0, 'cn1')
    expect(g.quotes.cn1.price / p).toBeGreaterThanOrEqual(1.3); expect(g.quotes.cn1.price / p).toBeLessThanOrEqual(1.45)
  })
  it.each([['borrow', 1, 'short', 4], ['double', 2, 'short', 4], ['triple', 3, 'long', 6]] as const)
    ('%s 单笔免息与其他批次隔离，到期恢复收费', (key, lev, side, weeks) => {
      const g = game(); trade(g, 'cn1', side, lev, .1)
      const first = projectBill(g).interest; use(g, key); trade(g, 'cn1', side, lev, .25)
      expect(first).toBeGreaterThan(0); expect(projectBill(g).interest).toBeCloseTo(first)
      expect(g.perks[key]).toBeUndefined()
      ticks(g, weeks * TICKS)
      const before = g.ledger.interest; tickMarket(g)
      expect(g.ledger.interest - before).toBeGreaterThan(first / (4 * TICKS))
    })
  it('免佣只在成功建仓后扣除，免佣前的失败不消耗', () => {
    const g = game(); use(g, 'fee'); trade(g, 'al12', 'long', 1, 1)
    expect(g.perks.fee).toBeTruthy()
    const before = g.cash; trade(g, 'cn1', 'long', 1, .5)
    expect(g.cash).toBeCloseTo(before - g.positions.cn1.margin); expect(g.ledger.fees).toBe(0)
  })
  it.each([['put', .5], ['shield', 1]] as const)('%s 逐周补偿实际持仓损失，且不改变行情', (key, rate) => {
    const g = game(); trade(g, 'cn1', 'long', 1, .25); use(g, key)
    const cash = g.cash, p = g.positions.cn1, price = g.quotes.cn1.price
    g.quotes.cn1.steps = Array(TICKS).fill(-.001); ticks(g, TICKS)
    expect(g.cash - cash).toBeCloseTo((price - g.quotes.cn1.price) * p.qty * rate)
    expect(g.ledger.trading).toBeCloseTo(g.cash - cash)
  })
  it('主力护盘只在四周窗口托底，随后可下跌', () => {
    const g = game(); trade(g, 'cn1', 'long', 1, .1); use(g, 'floor')
    for (let i = 0; i < 5; i++) {
      const start = g.quotes.cn1.price
      g.quotes.cn1.steps = Array(TICKS).fill(-.001); ticks(g, TICKS)
      if (i < 4) expect(g.quotes.cn1.price).toBe(start)
      else expect(g.quotes.cn1.price).toBeLessThan(start)
    }
  })
  it('三倍超级杠杆放宽强平线且不保护普通账户', () => {
    const g = game(), plain = game(); use(g, 'triple')
    for (const account of [g, plain]) {
      trade(account, 'cn1', 'long', 3, .25); account.quotes.cn1.price *= .72; checkMargins(account)
    }
    expect(g.positions.cn1).toBeDefined(); expect(plain.positions.cn1).toBeUndefined()
  })
  it('强制反手对两腿免佣，保留已实现盈亏', () => {
    const g = game(); trade(g, 'cn1', 'long', 2, .25); const old = g.positions.cn1, fees = g.ledger.fees
    g.quotes.cn1.price *= 1.1; use(g, 'reverse')
    expect(g.positions.cn1.side).toBe('short'); expect(g.positions.cn1.qty).toBe(old.qty)
    expect(g.ledger.fees).toBe(fees); expect(g.ledger.trading).toBeCloseTo(old.entry * .1 * old.qty)
  })
  it('悔单只适用于浮亏，退回原始保证金与开仓费并留下四周预测', () => {
    const g = game(), cash = g.cash; trade(g, 'cn1', 'short', 3, .5); use(g, 'rewind')
    expect(g.inventory).toEqual(['rewind']); g.quotes.cn1.price *= 1.15; useItem(g, 0, 'cn1')
    expect(g.positions.cn1).toBeUndefined(); expect(g.cash).toBeCloseTo(cash); expect(g.lastClue?.returns).toHaveLength(4)
  })
  it('85折直接成交，九折券绑定藏品，半价房产不足额可重试', () => {
    const g = game(); use(g, 'discount')
    expect(g.positions.cn1.entry).toBeCloseTo(g.quotes.cn1.price * .85)
    use(g, 'artDiscount', 'al5'); g.cash = 5e6; trade(g, 'al5', 'long', 1, .25)
    expect(g.positions.al5.entry).toBeCloseTo(g.quotes.al5.price * .9)
    g.cash = 2e5; use(g, 'half', 'al1'); expect(g.inventory).toEqual(['half'])
    g.cash = 2e6; useItem(g, 0, 'al1'); expect(g.homes.al1.basis).toBe(600000)
  })
  it('首付直降只在目标按揭兑现，并免交割费用', () => {
    const g = game(); g.cash = 5e5; use(g, 'down', 'al1'); buyHome(g, 'al1', true)
    expect(g.homes.al1.loan).toBeCloseTo(960000); expect(g.cash).toBeCloseTo(260000); expect(g.ledger.fees).toBe(0)
  })
  it('固收包销抵消已安排的违约冲击并支付两倍票息', () => {
    const g = game(), other = game(); trade(g, 'fi12', 'long', 1, .25)
    const coupon = projectBill(g).coupon; use(g, 'coupon', 'fi12'); expect(projectBill(g).coupon).toBeCloseTo(2 * coupon)
    for (const account of [g, other]) { account.quotes.fi12.defaultLoss = .3; ticks(account, TICKS) }
    expect(g.quotes.fi12.price).toBeGreaterThan(other.quotes.fi12.price * 1.35)
  })
  it('短线研报与天眼区间对应实际收盘，雷达仅标出页签两端', () => {
    const g = game(); use(g, 'brief'); expect(g.lastClue?.returns).toHaveLength(2)
    use(g, 'eye'); const c = g.lastClue!, price = g.quotes.cn1.price
    use(g, 'radar'); expect(Object.values(g.insights).filter(s => /^(领涨|承压)/.test(s.text))).toHaveLength(4)
    for (const r of c.returns) { ticks(g, TICKS); expect(g.quotes.cn1.price / price - 1).toBeCloseTo(r, 10) }
  })
  it('宏观天眼提供周期起止与强弱类目，私信可回复获取预测', () => {
    const g = game(); use(g, 'cycle'); expect(g.inbox.at(-1)?.body).toMatch(/领涨.+承压.+至/)
    use(g, 'letter'); const m = g.inbox.at(-1)!
    expect(['purple', 'gold']).toContain(npcById[m.npcId!].tier); replyMail(g, m.id, 'intel'); expect(g.lastClue).toBeTruthy()
  })
  it('精力、名望、现金与经常性支出卡入账', () => {
    const g = game(); g.energy = 0; use(g, 'coffee'); expect(g.energy).toBe(4)
    use(g, 'rebate'); use(g, 'dividend'); use(g, 'fortune'); use(g, 'notes')
    expect(g.ledger.incidental).toBe(565000); expect(g.stats.ability).toBe(origins.coder.stats.ability + 21)
    expect(npcById[g.inbox.at(-1)!.npcId!].tier).toBe('red')
    const living = projectBill(g).living; use(g, 'frugal'); nextMonth(g)
    expect(g.pendingStatement!.living).toBeCloseTo(living * .7); confirmStatement(g); expect(projectBill(g).living).toBe(living)
  })
})

describe('月末与存档边界', () => {
  it('账单收支逐项对账，已发生的转账不重复扣收，点击确认才归档', () => {
    let g = game(); const starting = g.cash
    use(g, 'rebate'); strollPlace(g, 'mall', 'suit'); strollPlace(g, 'school', 'creditLab')
    trade(g, 'cn1', 'long', 2, .25); const position = g.positions.cn1
    tickMarket(g); const realized = (g.quotes.cn1.price - position.entry) * position.qty; closePosition(g, 'cn1')
    const fees = g.ledger.fees, gear = g.ledger.equipment
    nextMonth(g)
    const b = g.pendingStatement!, sum = (o: Record<string, number>) => Object.values(o).reduce((v, n) => v + n, 0)
    expect(b.income).toEqual({ salary: 18500, rent: 0, coupon: 0, trading: realized, incidental: 15000 })
    expect(b.expenses).toMatchObject({ living: 4500, housing: 3800, mortgage: 0, services: 1800, equipment: gear, poker: 0, fees })
    expect(b.expenses.interest).toBeGreaterThan(0)
    expect(b.netCashFlow).toBeCloseTo(sum(b.income) - sum(b.expenses)); expect(g.cash - starting).toBeCloseTo(b.netCashFlow)
    expect(b.netWorthChange).toBeCloseTo(netWorth(g) - g.startingWorth)
    for (const k of statKeys) expect(b.statGrowth[k]).toBe(g.stats[k] - origins.coder.stats[k])
    expect(g.bills).toHaveLength(0); expect(reduceGame(g, { type: 'tick' })).toBe(g)
    g = resume(g); confirmStatement(g); confirmStatement(g)
    expect(g.week).toBe(4); expect(g.bills).toEqual([b]); expect(g.inbox.filter(m => m.category === 'bill').map(m => m.statement)).toEqual([b])
  })
  it('旧键保留历史纪录，新键保存进度与随机序列后才清理旧档', () => {
    const port = store(), g = game()
    expect(SAVE_KEY).toBe('shanghaitan-v2-core')
    port.setItem('shanghaitan-landscape-v4', JSON.stringify({ version: 4, history: [{ id: 'v4-7', name: '申', worth: 7, title: '沪上小散' }] }))
    const loaded = loadArchive(port); expect(loaded.history).toHaveLength(1); expect(port.getItem('shanghaitan-landscape-v4')).toBeNull()
    use(g, 'chip'); startHand(g); const restored = resume(g)
    swap(g, 0); swap(restored, 0); expect(restored).toEqual(g)
  })
  it('824周逐跳推进，206张账单归档，同一终局读档后所有账户数字有限', () => {
    const g = game(204, 'heir'); trade(g, 'fi12', 'long', 3, .25); trade(g, 'cm4', 'short', 2, .25)
    for (let w = 0; w < 824; w++) {
      expect(g.week).toBe(w); ticks(g, TICKS)
      expect(Object.values(g.quotes).every(q => Number.isFinite(q.price) && q.price > 0)).toBe(true)
      expect(Number.isFinite(netWorth(g))).toBe(true)
    }
    expect(g.ended).toBe(true); expect(g.bills.length).toBe(206)
    expect(g.inbox.filter(m => m.category === 'bill')).toHaveLength(206)
    expect(JSON.stringify(g, (_k, v) => { if (typeof v === 'number' && !Number.isFinite(v)) throw Error('非有限数值'); return v })).toBeTruthy()
    expect(resume(g)).toEqual(g)
  })
})

describe('联名卡的专属交割与情报', () => {
  it.each([
    ['familyCheque', 'al2'], ['auctionHome', 'al1'], ['authenticSeal', 'al9'], ['distressedDebt', 'fi6'],
  ] as const)('%s 按约定折扣和贷款条款完成交割', (card, id) => {
    const g = game(); g.cash = 1e7; use(g, card, id)
    if (card === 'familyCheque' || card === 'auctionHome') {
      buyHome(g, id, true)
      const h = g.homes[id]
      if (card === 'familyCheque') {
        expect(h.loan).toBeCloseTo(assetById[id].price * .8); expect(projectBill(g).mortgage).toBeCloseTo(h.principal)
      } else expect(h.basis).toBeCloseTo(assetById[id].price * .8)
    } else {
      expect(g.positions[id].qty).toBe(1)
      expect(g.positions[id].entry).toBeCloseTo(assetById[id].price * (card === 'authenticSeal' ? .8 : .75))
      if (card === 'distressedDebt') expect(g.insights[id].text).toMatch(/减记/)
    }
  })
  it.each([
    ['blockDesk', 'cn1'], ['shortList', 'cn1'], ['oilDesk', 'cm2'], ['waferOrder', 'cn5'], ['freightBook', 'cn8'], ['trialReadout', 'gl8'],
  ] as const)('%s 定向干预实际价格并兑现附加权益', (card, id) => {
    const g = game(), control = game(); use(g, card, id)
    if (card === 'shortList') expect(g.perks.borrow).toBe(id)
    if (card === 'trialReadout' || card === 'blockDesk') expect(g.lastClue?.assetId).toBe(id)
    ticks(g, 2 * TICKS); ticks(control, 2 * TICKS)
    expect((g.quotes[id].price - control.quotes[id].price) * (card === 'shortList' ? -1 : 1)).toBeGreaterThan(0)
    expect(g.quotes.al3.price).toBe(control.quotes.al3.price)
  })
  it.each([
    ['earningsCall', 'gl1'], ['cloAudit', 'fi12'], ['channelCheck', 'cn1'], ['fabSchedule', 'cn5'],
  ] as const)('%s 精准覆盖专属赛道', (card, id) => {
    const g = game(); use(g, card)
    expect(g.insights[id].until).toBe((card === 'cloAudit' ? 12 : 4) * TICKS)
    expect(g.insights.al4).toBeUndefined()
    if (card === 'channelCheck') expect(g.stats.charm).toBe(origins.coder.stats.charm + 2)
  })
  it('宏观预案披露真实后续事件，承销团保函同时覆盖利息与信用保障', () => {
    const g = game(); use(g, 'policyMemo')
    const future = eventsAt(g.seed, 2).find(e => e.layer === 'macro')!
    expect(g.inbox.at(-1)?.body).toContain(future.title)
    trade(g, 'fi12', 'long', 1, .25); const base = projectBill(g).coupon; use(g, 'creditLine', 'fi12')
    expect(g.insights.fi12.text).toContain('减记'); expect(projectBill(g).coupon).toBeCloseTo(2 * base)
  })
  it('私行协议收益与藏品借展按实际余额及数量入账', () => {
    const g = game(), cash = g.cash; use(g, 'privateDeposit')
    expect(g.cash).toBe(cash * 1.01); expect(g.stats.wealth).toBe(origins.coder.stats.wealth + 2)
    use(g, 'cardExhibit', 'al5'); expect(g.inventory).toEqual(['cardExhibit'])
    trade(g, 'al5', 'long', 1, 1); const value = g.positions.al5.qty * g.quotes.al5.price
    useItem(g, 0, 'al5'); expect(g.ledger.incidental).toBeCloseTo(cash * .01 + value * .02)
  })
  it('全账户四周护盾覆盖开局继承的房产', () => {
    const g = game(7, 'heir'), cash = g.cash, price = g.quotes.al1.price
    use(g, 'shield'); g.quotes.al1.steps = Array(TICKS).fill(-.00075); ticks(g, TICKS)
    expect(g.cash - cash).toBeCloseTo(price - g.quotes.al1.price)
    expect(g.ledger.trading).toBeGreaterThan(0)
  })
})
