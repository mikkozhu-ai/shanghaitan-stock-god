import { quietLife } from '../lifeLine'
import { train, maxEnergy, salaryMultiplier, financeFactor } from '../stats'
import { feeRate } from '../trading'
import { describe, expect, it } from 'vitest'
import { assets, categories } from '../../content/assets'
import { cards } from '../../content/cards'
import { visitCompany } from '../social'
import { cityEvents as events } from '../../content/cityEvents'
import { origins, type OriginId } from '../../content/origins'
import { createGame, rankings, reduceGame } from '../state'
import { type Game, TICKS, assetById } from '../model'
import { buyHome, closePosition, netWorth, sellHome, trade, sizes } from '../trading'
import { projectBill, settleMonth } from '../billing'
import { dateAt, generateMacro, TOTAL_WEEKS } from '../macro'
import { confirmStatement, nextMonth, openNextDay, prepareWeek, tickMarket } from '../market'
import { observe } from '../fieldResearch'
import { resolveCityEvent } from '../cityEvents'
import { strollPlace } from '../social'
import { loadArchive, recordGame, SAVE_KEY, saveArchive } from '../storage'

const game = (seed = 41, origin: OriginId = 'coder') => createGame({ name:'阿申', age:25, origin, avatar:'broker_f' }, seed)

const week = (g: Game) => { for (let i = 0; i < TICKS; i++) { quietLife(g); tickMarket(g); openNextDay(g) } if (g.pendingStatement) confirmStatement(g) }
const memory = () => {
  const m = new Map<string,string>()
  return { getItem: (k:string) => m.get(k) ?? null, setItem: (k:string,v:string) => { m.set(k,v) }, removeItem: (k:string) => { m.delete(k) } }
}

describe('开盘与内容表', () => {
  it('五分类数量、唯一代码、开盘全量报价', () => {
    const g = game()
    expect(Object.fromEntries(Object.keys(categories).map(k => [k,assets.filter(a => a.category === k).length])))
      .toEqual({ cn:12, global:12, fi:12, comm:4, alt:12 })
    expect(new Set(assets.map(a => a.code)).size).toBe(52)
    expect(Object.keys(g.quotes)).toHaveLength(52)
    for (const a of assets) expect(g.quotes[a.id].price).toBe(a.price)
  })
  it('资金充足时每一种标的均可在 W1 成交', () => {
    for (const a of assets) {
      const g = game()
      if (a.category === 'global') { while (!g.closed) tickMarket(g); openNextDay(g) }
      g.cash = 1e8
      if (a.down) { buyHome(g,a.id,false); expect(g.homes[a.id]).toBeDefined() }
      else { trade(g,a.id,'long',1,1); expect(g.positions[a.id].qty).toBeGreaterThan(0) }
    }
  })
  it('固收的十二种票息评级、房产与六档奖池完整', () => {
    const bonds = assets.filter(a => a.category === 'fi')
    expect(bonds.map(a => a.id)).toEqual(Array.from({ length: 12 }, (_, i) => 'fi' + (i + 1)))
    expect(bonds.map(a => [a.name, a.code, a.coupon, a.rating, a.risk])).toEqual([
      ['2年期国债', 'CN02Y', .024, 'AAA', 0], ['10年期国债', 'CN10Y', .034, 'AAA', 0],
      ['30年超长债', 'CN30Y', .040, 'AAA', 0], ['10年期美债', 'US10Y', .038, 'AAA', 0],
      ['30年期MBS', 'US30MBS', .056, 'AA+', .008], ['投资级科技债', 'IG-TECH', .052, 'AA', .002],
      ['垃圾级地产债', 'HY-PROP', .115, 'B+', .065], ['汽车金融ABS', 'AUTO-ABS', .054, 'AA+', .002],
      ['工业REITs', 'IND-REIT', .068, 'A', .012], ['科技私募信贷', 'TECH-PC', .108, 'BB', .048],
      ['1年银行存单', 'CN-CD1Y', .021, 'AAA', 0], ['1年美元存单', 'US-CD1Y', .036, 'AAA', 0],
    ])
    expect(assetById.fi7.price).toBe(86.5)
    expect(assets.filter(a => a.category === 'fi').every(a => a.rating && Number.isFinite(a.risk))).toBe(true)
    expect(assets.filter(a => a.down)).toHaveLength(4)
    expect(new Set(cards.map(c => c.id)).size).toBe(cards.length)
    expect([1,2,3,4,5,6].map(t=>cards.filter(c=>c.tier===t && !c.unlockNpcId).length)).toEqual([5,5,5,5,5,5])
    expect(events.length).toBeGreaterThanOrEqual(16)
  })
  it('各出身现金、风向和继承房产真实入账', () => {
    for (const id of Object.keys(origins) as OriginId[]) {
      const g = game(4,id), o = origins[id]
      expect(g.cash).toBe(o.cash)
      expect(Object.keys(g.homes)).toHaveLength(o.home ? 1 : 0)
      expect(assets.some(a => a.category === o.wind && g.quotes[a.id].insight)).toBe(true)
      if (id==='host') expect(projectBill(g).salary).toBeGreaterThan(0.69*o.income)
      else expect(projectBill(g).salary).toBe(Math.round(o.income * salaryMultiplier(o.stats.ability, 0)))
    }
  })
})

describe('交易与月结', () => {
  it.each([1,2,3] as const)('%ix 开多、保证金及完整平仓盈亏', lev => {
    const g = game(), start = g.cash, q = g.quotes.cn1, price = q.price
    const fee = feeRate(g,'cn1')
    trade(g,'cn1','long',lev,.5)
    const p = g.positions.cn1
    expect(p.margin).toBeCloseTo(p.qty * price / lev)
    expect(g.cash).toBeCloseTo(start - p.margin - p.qty * price * fee)
    q.price *= 1.2
    closePosition(g,'cn1')
    expect(g.cash).toBeCloseTo(start + p.qty * (q.price - price - (q.price + price) * fee))
    expect(g.positions.cn1).toBeUndefined()
  })
  it.each([.8,1.2])('空单按价格倍数 %f 反向计盈亏', multiple => {
    const g = game(), cash = g.cash, q = g.quotes.cn1
    trade(g,'cn1','short',2,1)
    const p = g.positions.cn1
    q.price *= multiple
    closePosition(g,'cn1')
    expect(g.cash).toBeCloseTo(cash + (p.entry - q.price) * p.qty - (p.entry + q.price) * p.qty * feeRate(g,'cn1'))
    expect(g.cash > cash).toBe(multiple < 1)
  })
  it.each(sizes)('快捷仓位 %f 计入佣金、保证金与整数单位', size => {
    const g = game(), cash = g.cash
    trade(g,'cn1','long',2,size)
    expect(g.positions.cn1.qty).toBe(Math.floor(cash * size / (g.quotes.cn1.price * (.5 + feeRate(g,'cn1')))))
    expect(g.cash).toBeGreaterThanOrEqual(-.000001)
  })
  it('同向加仓保留加权成本，反向委托被拒绝，藏品支持杠杆', () => {
    const g = game()
    trade(g,'cn1','long',1,.25)
    const first = g.positions.cn1
    g.quotes.cn1.price *= 2
    trade(g,'cn1','long',3,.5)
    const p = g.positions.cn1
    expect(p.entry * p.qty).toBeCloseTo(first.qty * first.entry + (p.qty - first.qty) * g.quotes.cn1.price)
    const cash = g.cash
    trade(g,'cn1','short',1,1)
    expect(g.cash).toBe(cash)
    expect(trade(g,'al5','short',2,1)).toBe(true)
  })
  it('固收按持仓市值派半年息，借券空单补偿列为支出', () => {
    for (const side of ['long','short'] as const) {
      const g = game()
      g.week = 7
      trade(g,'fi2',side,1,.5)
      const cash = g.cash
      g.quotes.fi2.price = 106
      settleMonth(g)
      const payout = g.positions.fi2.qty * 106 * .034 / 2
      expect(g.pendingStatement!.coupon).toBeCloseTo(side === 'long' ? payout : 0)
      expect(g.pendingStatement!.expenses.interest).toBeCloseTo(side === 'short' ? payout : 0)
      expect(g.cash).toBeCloseTo(cash + g.pendingStatement!.net + g.ledger.fees)
    }
  })
  it('信用紧缩的折价与实际违约冲击，安全国债不减记', () => {
    let impaired = 0
    for (let seed = 1; seed <= 80; seed++) {
      const g = game(seed), calm = game(seed)
      g.script[0].regime = 1
      calm.script[0].regime = 7
      prepareWeek(g); prepareWeek(calm)
      expect(g.quotes.fi1.defaultLoss).toBe(0)
      if (!g.quotes.fi7.defaultLoss) continue
      const start = g.quotes.fi7.price
      week(g); week(calm)
      expect(g.quotes.fi7.price).toBeLessThan(start * .94)
      expect(g.quotes.fi7.price).toBeLessThan(calm.quotes.fi7.price)
      expect(g.news.some(n => n.text.includes('垃圾级地产债确认本金减记'))).toBe(true)
      impaired++
    }
    expect(impaired).toBeGreaterThan(0)
  })
  it('非二代按揭首付、拆分月供、本金递减、减租、卖出结清', () => {
    const g = game(), a = assetById.al1
    g.cash = 500000
    expect(projectBill(g).housing).toBe(origins.coder.rent)
    buyHome(g,'al1',true)
    const loan = g.homes.al1.loan
    expect(loan).toBeCloseTo(840000)
    expect(g.cash).toBeCloseTo(500000 - a.price * (.3 + feeRate(g,'al1')))
    const b = projectBill(g)
    expect(b.housing).toBe(0)
    expect(b.rent).toBe(a.rent)
    expect(b.mortgage).toBeCloseTo(loan / 240 + loan * .003 * financeFactor(g))
    settleMonth(g)
    expect(g.homes.al1.loan).toBeCloseTo(loan - b.principal)
    confirmStatement(g)
    const cash = g.cash
    g.quotes.al1.price *= 1.1
    sellHome(g,'al1')
    expect(g.cash).toBeCloseTo(cash + g.quotes.al1.price * (1 - feeRate(g,'al1',true)) - loan + b.principal)
    expect(projectBill(g).housing).toBe(origins.coder.rent)
  })
  it('全款产权、资金不足与末期月供均正确', () => {
    const g = game()
    buyHome(g,'al2',true)
    expect(g.homes.al2).toBeUndefined()
    g.cash = 4e6
    buyHome(g,'al2',false)
    expect(g.homes.al2.loan).toBe(0)
    expect(projectBill(g).mortgage).toBe(0)
    g.homes.al2 = { basis:3200000, loan:10, principal:800 }
    settleMonth(g)
    expect(g.pendingStatement!.principal).toBe(10)
    expect(g.homes.al2.loan).toBe(0)
  })
})

describe('小游戏会话与每周次数', () => {
  it('开启商K扣除2点精力、现金与本周次数，并推进 RNG', () => {
    const g = game(17, 'coder'), before = g.rng
    while (!g.closed) tickMarket(g)
    const next = reduceGame(g, { type: 'START_MINIGAME', kind: 'ktv', tier: 'normal' })
    expect(next.energy).toBe(maxEnergy(g) - 2)
    expect(next.ktvLeft).toBe(1)
    expect(next.rng).not.toBe(before)
    expect(next.activeMinigame?.kind).toBe('ktv')
  })
})

describe('养成、时钟与存档', () => {
  it('城市事件结算真实代价与收益，重复回复不入账', () => {
    const g=game(); g.pendingCityEvent={ eventId:'bund_wallet',districtId:'bund',dayKey:0 }
    const rep=g.reputation
    resolveCityEvent(g,'police'); resolveCityEvent(g,'police')
    expect(g.reputation).toBe(rep+3)
    expect(g).not.toHaveProperty('traits')
  })
  it('实地调研取得当前方向的一条观察', () => {
    const g=game(); g.phase='breakToNight'; observe(g,'gold')
    expect(g.energy).toBe(maxEnergy(g)-1)
    expect(g.signals.at(-1)).toMatchObject({source:'field',assetId:'cm1'})
    expect(g.news.at(-1)?.text).toContain(assetById.cm1.name)
  })
  it('每周休整恢复精力，重复到访不重复收费', () => {
    const g=game(); g.phase='weekend'
    for (let w=0;w<120;w++) {
      g.week=w; g.energy=1; g.pendingCityEvent=null; strollPlace(g,'wutong','alleyWonton')
      expect(g.energy).toBe(2); const cash=g.cash
      strollPlace(g,'wutong','alleyWonton'); expect(g.cash).toBe(cash)
    }
    expect(projectBill(g).living).toBeCloseTo(origins.coder.living)
  })
  it('同 seed 可复现，每轮洗牌覆盖八种周期', () => {
    const one = generateMacro(1)
    expect(one).toEqual(generateMacro(1))
    expect(one).not.toEqual(generateMacro(2))
    expect(new Set(one.slice(0,8).map(p => p.regime)).size).toBe(8)
    expect(one.reduce((s,p) => s + p.months,0)).toBe(206)
  })
  it('部分周快进下月与逐跳推进完全一致、周一重置商K与牌局次数', () => {
    const g = game(), other = game()
    for (const x of [g,other]) { x.energy = 1; x.ktvLeft = 0; x.tableLeft = 0; tickMarket(x) }
    nextMonth(g)
    while (!other.pendingStatement) { tickMarket(other); openNextDay(other) }
    confirmStatement(g); confirmStatement(other)
    expect(g).toEqual(other)
    expect(g.energy).toBe(maxEnergy(g))
    expect(g.ktvLeft).toBe(2)
    expect(g.tableLeft).toBe(2)
  })
  it('824 周无非有限报价与账户数值，206 次月结，17 次跨年且终局不可推进', () => {
    const g = game(79,'heir')
    trade(g,'fi12','long',3,.25); trade(g,'cm4','short',3,.1)
    expect(dateAt(g.week)).toEqual({ year:2008, month:11, w:1 })
    for (let w = 0; w < TOTAL_WEEKS; w++) {
      expect(g.week).toBe(w)
      week(g)
      expect(Object.values(g.quotes).every(q => q.price > 0 && Number.isFinite(q.price))).toBe(true)
      expect(Number.isFinite(netWorth(g))).toBe(true)
    }
    expect(g.bills).toHaveLength(206)
    expect(g.bills.every(b => [b.net,b.salary,b.coupon,b.interest,b.mortgage].every(Number.isFinite))).toBe(true)
    expect(g.person.age).toBe(42)
    expect(dateAt(g.week)).toEqual({ year:2025, month:12, w:4 })
    expect(g.ended).toBe(true)
    expect(rankings).toHaveLength(6)
    expect(reduceGame(g,{ type:'month' })).toBe(g)
    const a = recordGame(loadArchive(),g)
    expect(recordGame(a,g).history).toHaveLength(1)
  }, 15_000)
  it('v2 完整保存 RNG 与状态，恢复后旧档历史去重保留', () => {
    const m = memory(), g = game()
    const a = recordGame(loadArchive(),g)
    expect(saveArchive(m,a)).toBe(true)
    const old = 'shanghaitan-pixel-v3'
    m.setItem(old, JSON.stringify({ archive:{ history:[{ id:'legacy', ending:'elite', equity:480000 }] } }))
    const loaded = loadArchive(m)
    expect(loaded.game).toEqual(g)
    expect(loaded.history[0].worth).toBe(480000)
    expect(m.getItem(old)).toBeNull()
    expect(loadArchive(m).history).toHaveLength(1)
  })
  it('兼容旧出身显示名、头像路径、已增长的年龄与旧市场邮件', () => {
    const g = game(23, 'host'), port = memory()
    const event = { layer: 'industry', sector: '航运周期', week: 0, title: '港口费率下调' }
    const person = { ...g.person, age: 46, origin: 'KTV男模', avatar: './art/avatar_female_collector.png' }
    const inbox = [...g.inbox, { id: 'm'+g.inbox.length, week: 0, read:false, category:'market', title:event.title, body:'旧公告', event }]
    port.setItem(SAVE_KEY, JSON.stringify({version:2, game:{ ...g, person, inbox }}))
    const restored = loadArchive(port).game!
    expect(restored.person).toEqual({ ...g.person, age:46, avatar:'retiree_f' })
    expect(restored.inbox.at(-1)?.event).toEqual(event)
    expect(restored.cash).toBe(g.cash)
  })
  it.each([
    ['heir', 'heir_m'],
    ['female_glam', 'heir_f'],
    ['coder', 'coder_m'],
    ['female_pro', 'broker_f'],
    ['host', 'host_m'],
    ['broker', 'retiree_m'],
    ['female_collector', 'retiree_f'],
    ['female_prodigy', 'prodigy_f'],
  ] as const)('旧存档头像 %s 正确迁移为 %s', (legacyAvatar, expected) => {
    const g = game(23, 'coder'), port = memory()
    const person = { ...g.person, avatar: legacyAvatar }
    port.setItem(SAVE_KEY, JSON.stringify({ version: 2, game: { ...g, person } }))
    const restored = loadArchive(port).game!
    expect(restored.person.avatar).toBe(expected)
  })
  it('神童学习经验翻倍，拜访公司生成圈内基本面情报', () => {
    const student = game(19,'prodigy'), coder = game(19)
    const start = student.stats.ability
    for (const g of [student,coder]) visitCompany(g,'cn5',0)
    expect(student.stats.ability - start).toBe(0)
    for (const g of [student,coder]) train(g, { ability: 8 })
    expect(student.xp.ability).toBe(16)
    expect(coder.xp.ability).toBe(8)
    expect(student.signals.at(-1)?.assetId).toBe('cn5')
    expect(student.signals.at(-1)?.topic).toBe('fundamental')
    expect(coder.signals.at(-1)?.assetId).toBe('cn5')
  })
  it('坏档仍可开局，存储故障不阻塞模拟', () => {
    const m = memory()
    m.setItem(SAVE_KEY,'{')
    expect(loadArchive(m).game).toBeNull()
    const g = game()
    delete g.quotes.fi12
    saveArchive(m, recordGame(loadArchive(),g))
    expect(loadArchive(m).game).toBeNull()
    expect(saveArchive(undefined,loadArchive())).toBe(false)
  })
  it('状态机不修改前态，进行小游戏期间时钟命令不会推进市场', () => {
    const g = game(), snapshot = JSON.stringify(g)
    const pending = reduceGame(g,{ type:'month' })
    const next = reduceGame(pending,{type:'CONFIRM_STATEMENT'})
    expect(next.week).toBe(4)
    expect(JSON.stringify(g)).toBe(snapshot)
    while (!next.closed) tickMarket(next)
    const inTable = reduceGame(next,{ type:'START_MINIGAME', kind:'table' })
    expect(inTable.activeMinigame?.kind).toBe('table')
    expect(reduceGame(inTable,{ type:'month' })).toBe(inTable)
  })
})
