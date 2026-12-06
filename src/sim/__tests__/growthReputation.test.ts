import { expect, it } from 'vitest'
import { assets } from '../../content/assets'
import { archiveStatement, settleMonth } from '../billing'
import { closePosition, trade, checkMargins } from '../trading'
import { createGame } from '../state'
import { checkBondStories, resolveBondMail } from '../bonds'
import { checkCircle } from '../derivedStats'
import { tickMarket } from '../market'
import { BARS_PER_SESSION } from '../calendar'
import { xpCost } from '../training'

const game = () => createGame({ origin:'coder', avatar:'coder_m', name:'林', age:27 }, 41)
function marketReturn(g: ReturnType<typeof game>, pct: number) {
  for (const a of assets.filter(a => a.category === 'cn')) g.quotes[a.id].price *= 1 + pct / 100
}

it('月度投资收益扣期初浮盈，须盈利且超额至少五个百分点，空仓无正奖励', () => {
  const g = game(), base = g.reputation
  g.week = 8 // 一月至二月，没有半年派息
  trade(g, 'fi1','long',1,.5)
  marketReturn(g, -5)
  g.quotes.fi1.price *= 1.04
  settleMonth(g)
  expect(g.reputation).toBe(base+1)
  expect(g.pendingStatement?.reputationChanges).toEqual({月度跑赢内股:1})
  archiveStatement(g); g.week += 4
  marketReturn(g, -5)
  settleMonth(g)
  expect(g.pendingStatement?.battleReport?.investmentProfit).toBeCloseTo(0)
  expect(g.reputation).toBe(base+1)
  const idle = game()
  marketReturn(idle,-20); settleMonth(idle)
  expect(idle.reputation).toBe(base)
  archiveStatement(idle); idle.week += 4
  marketReturn(idle,11); settleMonth(idle)
  expect(idle.reputation).toBe(base-1)
})

it('一次或多次大额平仓只奖一次，按月初净资产计量，下月重新计算', () => {
  const g = game(), base = g.reputation
  for (let month=0; month<2; month++) {
    for (let n=0; n<2; n++) {
      trade(g,'fi1','long',1,.5)
      g.quotes.fi1.price *= 1.25
      closePosition(g,'fi1')
    }
    expect(g.reputation).toBe(base + month*2)
    settleMonth(g)
    expect(g.pendingStatement?.reputationChanges).toEqual({一战成名:1,月度跑赢内股:1})
    settleMonth(g)
    expect(g.reputation).toBe(base+(month+1)*2)
    archiveStatement(g); g.week += 4
  }
})

it('完整自然年有实际成交、投资盈利、跑赢内股才累计胜年；工资不算投资', () => {
  for (const traded of [false,true]) {
    const g = game()
    for (let m=0; m<12; m++) {
      g.week = (m+2)*4 + 3 // 2009 年一月至十二月
      if (traded && m===0) {
        trade(g,'fi1','long',1,.5)
        g.quotes.fi1.price *= 1.1
        closePosition(g,'fi1')
      }
      marketReturn(g,-.5)
      if (m === 11) { g.stats.ability = 74; g.xp.ability = xpCost(74) }
      settleMonth(g)
      if (m===11) {
        expect(g.pendingStatement?.annual?.monthsCovered).toBe(12)
        expect(g.winningYears).toBe(Number(traded))
        expect(g.pendingStatement?.reputationChanges?.全年盈利并跑赢内股).toBe(traded ? 1 : undefined)
        expect(g.stats.ability).toBe(traded ? 75 : 74)
      }
      archiveStatement(g)
    }
  }
})

it('保证金强平、收盘后负债变现与月底债务分别记账，新行头没有债务豁免', () => {
  const g = game()
  trade(g,'cn1','short',1,.25)
  g.quotes.cn1.price *= 2
  checkMargins(g)
  expect(g.positions.cn1).toBeUndefined()
  settleMonth(g)
  expect(g.pendingStatement?.reputationChanges?.强制平仓).toBe(-3)
  for (const gent of [false,true]) {
    const d = game()
    trade(d,'cn2','long',1,.5)
    d.cash = -10000; d.debtMonths = 1; d.phase = 'statement'; d.closed = true
    if (gent) d.equipment = ['suit','pen','case']
    settleMonth(d)
    expect(d.pendingStatement?.forcedLiquidation).toBeGreaterThan(0)
    expect(d.pendingStatement?.reputationChanges?.强制平仓).toBe(-3)
    expect(d.pendingStatement?.reputationChanges?.月底负债).toBe(-2)
    expect(d.positions.cn2).toBeUndefined()
  }
})

it('羁绊现金和声望转换只发一次，并在往来后立即刷新背景', () => {
  const g = game()
  g.contacts.n02=5; checkBondStories(g,'n02')
  const letter = g.inbox.find(m => m.bondStoryKey === 'n02:5')!
  const base = g.reputation
  resolveBondMail(g,letter,'accept')
  expect(g.reputation).toBe(base+7)
  expect(resolveBondMail(g,g.inbox.find(m => m.id === letter.id)!,'accept')).toBe(false)
  expect(g.reputation).toBe(base+7)
  g.contacts.n03=5; checkBondStories(g,'n03')
  const cash = g.cash
  resolveBondMail(g,g.inbox.find(m => m.bondStoryKey === 'n03:5')!,'equity')
  expect(g.cash-cash).toBe(67000)
})

it('收盘才晋升，回撤不降级，同一预判成就再次发生仍累计次数', () => {
  const g = game()
  g.cash = 1e6; g.reputation=30
  tickMarket(g); expect(g.circle).toBe(0)
  while (!g.closed) tickMarket(g)
  expect(g.circle).toBe(1)
  g.cash = 0; checkCircle(g); expect(g.circle).toBe(1)
  const p = game()
  trade(p,'cn1','long',1,.25)
  p.predictionHits=19
  p.achievements!.push('ach_reveal_hit')
  p.stats.ability=99; p.xp.ability=xpCost(99)
  p.quotes.cn1.steps[0]=.1
  tickMarket(p)
  expect(p.predictionHits).toBe(20)
  expect(p.stats.ability).toBe(100)
  for(let i=1;i<BARS_PER_SESSION;i++) tickMarket(p)
  expect(p.predictionHits).toBe(20)
})
