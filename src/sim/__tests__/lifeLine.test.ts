import { salaryMultiplier } from '../stats'
import { expect, it } from 'vitest'
import { lifeLines } from '../../content/lifeLines'
import { origins, type OriginId } from '../../content/origins'
import { projectBill } from '../billing'
import { chooseLife, dueWeek, lifeTerms, lifeRequirement, pendingLife, quietLife, updateLife } from '../lifeLine'
import { confirmStatement, nextMonth, tickMarket } from '../market'
import { createGame, reduceGame } from '../state'
import { sequence } from '../rng'
import { netWorth } from '../trading'
import { loadArchive, SAVE_KEY } from '../storage'

const ids = Object.keys(origins) as OriginId[]
const game = (origin: OriginId,seed: number) => createGame({ origin, name:'申', age:origins[origin].defaultAge, avatar:origins[origin].avatars.m },seed)
it.each(ids)('%s 的二十组随机选择走完全程', async origin => {
  const stats: number[] = []
  for (let seed=1;seed<=20;seed++) {
    const g = game(origin,seed)
    const rng = sequence(seed*9719)
    while (!g.ended) {
      const e = pendingLife(g)
      if (e) {
        const options = e.choices.map((o,i) => lifeRequirement(g,o) ? -1 : i).filter(i => i >= 0)
        expect(chooseLife(g,options[Math.floor(rng.next()*options.length)])).toBe(true)
      } else if (g.pendingStatement) confirmStatement(g)
      else nextMonth(g)
    }
    expect(g.lifeChoices.map(c => c.event).sort()).toEqual(lifeLines[origin].map(e => e.id).sort())
    stats.push(netWorth(g))
    await new Promise<void>(r => setImmediate(r))
  }
  console.log('随机躺平',origin,Math.round(Math.min(...stats)),Math.max(...stats)/game(origin,1).startingWorth)
  expect(Math.min(...stats)).toBeGreaterThanOrEqual(-500000)
  expect(Math.max(...stats)/game(origin,1).startingWorth).toBeLessThanOrEqual(6)
}, 360000)
it('每个关口阻塞行情，每个选项可结算，前提不足时保持原档', () => {
  for (const origin of ids) for (const e of lifeLines[origin]) for (const [i,o] of e.choices.entries()) {
    const g = game(origin,7)
    g.pendingLifeEvent = e.id
    tickMarket(g)
    expect(g.tick).toBe(0)
    g.cash = g.reputation = g.circle = 0
    if (o.reputation || o.circle || o.reserve || (o.cash ?? 0)<0) expect(reduceGame(g,{ type:'CHOOSE_LIFE',index:i })).toBe(g)
    g.cash = 1e7; g.reputation = 100; g.circle = 4
    expect(chooseLife(g,i)).toBe(true)
    expect(g.lifeChoices.at(-1)?.option).toBe(i)
    expect(e.body.length).toBeLessThanOrEqual(70)
    expect(o.label.length).toBeLessThanOrEqual(12)
    expect(o.result.length).toBeLessThanOrEqual(30)
  }
})
it('旧档只追记过期关口，毕业生沿用大厂工资', () => {
  const g = game('prodigy',7)
  g.week=384; g.person.age=24
  const raw=JSON.stringify({version:5,game:g})
  const restored=loadArchive({getItem:k=>k===SAVE_KEY?raw:null,setItem(){},removeItem(){}}).game!
  expect(restored.cash).toBe(g.cash)
  expect(restored.lifeChoices.map(c=>c.event)).toEqual(['exam','campus','graduate'])
  expect(restored.lifeChoices.every(c=>c.historical)).toBe(true)
})
it('延迟结算到期只发一封回执，读档不改变金额', () => {
  const g=game('retiree',19)
  g.pendingLifeEvent='friend'
  chooseLife(g,0)
  const raw=JSON.stringify({version:6,game:g})
  const copy=loadArchive({getItem:k=>k===SAVE_KEY?raw:null,setItem(){},removeItem(){}}).game!
  for (const run of [copy,g]) {
    run.week+=48
    updateLife(run); quietLife(run); updateLife(run)
    expect(run.inbox.filter(m=>m.title.includes('到期回执'))).toHaveLength(1)
  }
  expect(copy.cash).toBe(g.cash)
  expect(dueWeek(copy,lifeLines.retiree[0])).toBe(dueWeek(g,lifeLines.retiree[0]))
})

it('跳槽加薪计入账单，恢复和工资各在自己的周数到期',()=>{
  const g=game('coder',7)
  const base=origins.coder.income * salaryMultiplier(g.stats.ability,0)
  g.pendingLifeEvent='offer'
  chooseLife(g,0)
  expect(projectBill(g).salary).toBe(Math.round(base*1.3))
  expect(projectBill(g).lifeReasons).toContain('晋升还是跳槽·跳去软件园')
  g.week=11
  expect(lifeTerms(g).recovery).toBe(-1)
  g.week++
  expect(lifeTerms(g).recovery).toBe(0)
  expect(lifeTerms(g).salary).toBe(1.3)
  g.week=48
  expect(lifeTerms(g).salary).toBe(1)
  expect(projectBill(g).lifeReasons).toEqual([])
})

it('二代遇到房价大涨，接班兼领两笔现金仍不越过六倍',()=>{
  const g=game('heir',14)
  while(!g.ended) {
    if(g.pendingLifeEvent) chooseLife(g,g.pendingLifeEvent==='business' ? 2 : 0)
    else if(g.pendingStatement) confirmStatement(g)
    else nextMonth(g)
  }
  expect(netWorth(g)/g.startingWorth).toBeLessThanOrEqual(6)
},30000)
