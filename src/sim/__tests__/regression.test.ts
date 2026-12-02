import { maxEnergy, swapCost, financeFactor } from '../stats'
import { feeRate } from '../trading'
import { describe, expect, it } from 'vitest'
import { assets, categories } from '../../content/assets'
import { cards } from '../../content/cards'
import { events } from '../../content/events'
import { origins, type OriginId } from '../../content/origins'
import { createGame, rankings, reduceGame } from '../state'
import { type Game, TICKS, assetById } from '../model'
import { buyHome, closePosition, netWorth, sellHome, trade, sizes } from '../trading'
import { projectBill, settleMonth } from '../billing'
import { dateAt, generateMacro, TOTAL_WEEKS } from '../macro'
import { confirmStatement, nextMonth, openNextDay, prepareWeek, tickMarket } from '../market'
import { deck, evaluateHand, startHand, swap, type Suit } from '../poker'
import { encounter, research, rest } from '../actions'
import { loadArchive, recordGame, SAVE_KEY, saveArchive } from '../storage'

const game = (seed = 41, origin: OriginId = 'coder') => createGame({ name:'阿申', age:25, origin, avatar:'female_pro' }, seed)

const week = (g: Game) => { for (let i = 0; i < TICKS; i++) { tickMarket(g); openNextDay(g) } if (g.pendingStatement) confirmStatement(g) }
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
      g.cash = 1e8
      if (a.down) { buyHome(g,a.id,false); expect(g.homes[a.id]).toBeDefined() }
      else { trade(g,a.id,'long',1,1); expect(g.positions[a.id].qty).toBeGreaterThan(0) }
    }
  })
  it('固收的十二种票息评级、房产与六档奖池完整', () => {
    expect(assets.filter(a => a.category === 'fi').map(a => a.coupon)).toEqual([.022,.034,.04,.046,.054,.092,.052,.07,.088,.058,.095,.165])
    expect(assets.filter(a => a.category === 'fi').every(a => a.rating && Number.isFinite(a.risk))).toBe(true)
    expect(assets.filter(a => a.down)).toHaveLength(4)
    expect(new Set(cards.map(c => c.id)).size).toBe(54)
    expect([1,2,3,4,5,6].map(t=>cards.filter(c=>c.tier===t && !c.unlockNpcId).length)).toEqual([6,7,7,7,5,4])
    expect(events.length).toBeGreaterThanOrEqual(16)
  })
  it('四大出身现金、风向和继承房产真实入账', () => {
    for (const id of Object.keys(origins) as OriginId[]) {
      const g = game(4,id), o = origins[id]
      expect(g.cash).toBe(o.cash)
      expect(Object.keys(g.homes)).toHaveLength(o.home ? 1 : 0)
      expect(assets.some(a => a.category === o.wind && g.quotes[a.id].insight)).toBe(true)
      if (id==='host') expect(projectBill(g).salary).toBeGreaterThan(0.69*o.income)
      else expect(projectBill(g).salary).toBe(o.income)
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
  it('固收按持仓市值派月息，借券空单补付票息', () => {
    for (const side of ['long','short'] as const) {
      const g = game()
      trade(g,'fi2',side,1,.5)
      const cash = g.cash
      g.quotes.fi2.price = 106
      settleMonth(g)
      expect(g.pendingStatement!.coupon).toBeCloseTo(g.positions.fi2.qty * 106 * .034 / 12 * (side === 'long' ? 1 : -1))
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
      if (!g.quotes.fi12.defaultLoss) continue
      const start = g.quotes.fi12.price
      week(g); week(calm)
      expect(g.quotes.fi12.price).toBeLessThan(start * .94)
      expect(g.quotes.fi12.price).toBeLessThan(calm.quotes.fi12.price)
      expect(g.news.some(n => n.text.includes('CLO劣后权益 发生信用违约'))).toBe(true)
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

describe('三张牌桌与可持有道具', () => {
  it.each([
    { ranks:[2,5,9], tier:1 }, { ranks:[2,2,9], tier:2 }, { ranks:[14,2,3], tier:3 },
    { ranks:[12,13,14], tier:3 }, { ranks:[14,2,9], tier:4, flush:true },
    { ranks:[8,9,10], tier:5, flush:true }, { ranks:[8,8,8], tier:6 },
  ])('牌型 $ranks / $tier', ({ranks,tier,flush}) => {
    const suits: Suit[] = ['♠','♥','♦']
    expect(evaluateHand(ranks.map((rank,i) => ({rank,suit:flush ? '♠' : suits[i]}))).tier).toBe(tier)
  })
  it.each(['coder','host'] as const)('%s 换牌消耗筹码、推进 RNG、弃牌不回牌堆', origin => {
    const g = game(17,origin), before = g.rng
    expect(deck()).toHaveLength(52)
    startHand(g)
    expect(g.energy).toBe(maxEnergy(g)-3)
    expect(g.hands).toBe(2)
    expect(g.rng).not.toBe(before)
    const seen = [...g.table!.hand]
    for (let i = 0; i < origins[origin].swaps; i++) {
      const rng = g.rng
      swap(g,0)
      expect(g.rng).not.toBe(rng)
      expect(seen).not.toContainEqual(g.table!.hand[0])
      seen.push(g.table!.hand[0])
    }
    const final = JSON.stringify(g.table)
    swap(g,1)
    expect(JSON.stringify(g.table)).toBe(final)
    expect(g.cash).toBe(origins[origin].cash - swapCost(g) * origins[origin].swaps)
  })

})

describe('养成、时钟与存档', () => {
  it('意外事件入账、永久特质及精力门槛', () => {
    const g = game()
    encounter(g)
    const e = events.find(e => g.notice.startsWith(e.title))!
    expect(g.cash).toBe(origins.coder.cash + e.cash)
    expect(g.energy).toBe(maxEnergy(g)-2)
    if (e.trait) expect(g.traits).toContain(e.trait)
    g.energy = 0
    const rng = g.rng
    encounter(g)
    expect(g.rng).toBe(rng)
  })
  it('实地调研仅点亮当前市场的一到两个真实方向', () => {
    const g = game()
    research(g,'comm')
    expect(g.energy).toBe(maxEnergy(g)-2)
    const researched = assets.filter(a => a.category === 'comm' && g.quotes[a.id].insight)
    expect([1,2]).toContain(researched.length)
    expect(g.news.at(-1)?.text).toContain(researched[0].name)
  })
  it('每周休整恢复精力，永久成长影响后续账单或行动', () => {
    const g = game()
    for (let w = 0; w < 120; w++) {
      g.energy = 1; rest(g); expect(g.energy).toBe(5)
      const rng = g.rng
      rest(g); expect(g.rng).toBe(rng)
      week(g)
    }
    expect(g.traits).toHaveLength(4)
    expect(projectBill(g).living).toBeCloseTo(origins.coder.living * .88)
    const before = g.energy
    research(g,'fi')
    expect(g.energy).toBe(before - 1)
  })
  it('同 seed 可复现，每轮洗牌覆盖八种周期', () => {
    const one = generateMacro(1)
    expect(one).toEqual(generateMacro(1))
    expect(one).not.toEqual(generateMacro(2))
    expect(new Set(one.slice(0,8).map(p => p.regime)).size).toBe(8)
    expect(one.reduce((s,p) => s + p.months,0)).toBe(206)
  })
  it('部分周快进下月与逐跳推进完全一致、月底恢复精力和牌局', () => {
    const g = game(), other = game()
    for (const x of [g,other]) { x.energy = 1; x.hands = 0; tickMarket(x) }
    nextMonth(g)
    while (!other.pendingStatement) tickMarket(other)
    confirmStatement(g); confirmStatement(other)
    expect(g).toEqual(other)
    expect(g.energy).toBe(5)
    expect(g.hands).toBe(3)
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
  })
  it('v2 完整保存牌桌与 RNG，恢复后换牌结果不变，旧档历史去重保留', () => {
    const m = memory(), g = game()
    startHand(g)
    const a = recordGame(loadArchive(),g)
    expect(saveArchive(m,a)).toBe(true)
    const old = 'shanghaitan-pixel-v3'
    m.setItem(old, JSON.stringify({ archive:{ history:[{ id:'legacy', ending:'elite', equity:480000 }] } }))
    const loaded = loadArchive(m)
    expect(loaded.game).toEqual(g)
    expect(loaded.history[0].worth).toBe(480000)
    expect(m.getItem(old)).toBeNull()
    expect(loadArchive(m).history).toHaveLength(1)
    swap(g,1); swap(loaded.game!,1)
    expect(loaded.game).toEqual(g)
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
  it('状态机不修改前态，开桌后不会因时钟或重复命令丢牌', () => {
    const g = game(), snapshot = JSON.stringify(g)
    const pending = reduceGame(g,{ type:'month' })
    const next = reduceGame(pending,{type:'CONFIRM_STATEMENT'})
    expect(next.week).toBe(4)
    expect(JSON.stringify(g)).toBe(snapshot)
    const poker = reduceGame(next,{ type:'deal' })
    expect(reduceGame(poker,{ type:'month' })).toBe(poker)
    const swapped = reduceGame(poker,{ type:'swap',index:1 })
    expect(swapped.table?.hand).not.toEqual(poker.table?.hand)
  })
})
