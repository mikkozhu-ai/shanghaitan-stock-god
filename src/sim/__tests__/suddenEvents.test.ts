import { refreshDerivedStats } from '../derivedStats'
import { describe, expect, it } from 'vitest'
import { assets } from '../../content/assets'
import { prototypes } from '../../content/worldEvents'
import { BARS_PER_DAY, BARS_PER_SESSION, calendarAt, isMarketOpen, sessionAt, TICKS } from '../calendar'
import { bulletin, confirmStatement, openNextSession, tickMarket } from '../market'
import { TOTAL_WEEKS } from '../macro'
import { assetById, clock, type Game } from '../model'
import { forecast, weekPlan } from '../prices'
import { createGame } from '../state'
import { loadArchive, SAVE_KEY } from '../storage'
import { distributeShock, eventDrift, eventsAt, firstTradableBar } from '../worldEvents'

const create = () => createGame({ origin:'coder', avatar:'coder_m', name:'林', age:30 }, 41)
const forbidden = /下周前瞻|价格漂移|传导|利好|利空|上涨|下跌|受益|承压|[%％]/
const bulletinForbidden = /下周前瞻|价格漂移|[%％]/
const calendar = Array.from({length: TOTAL_WEEKS}, (_,w) => eventsAt(41, w)).flat()
function next(g: Game) {
  tickMarket(g)
  if (g.pendingStatement) confirmStatement(g)
  else if (g.closed) openNextSession(g)
}
describe('突发公告与跨周定价', () => {
  it('220类事件的每个情景只发布原预期和实际事实', () => {
    expect(new Set(calendar.map(e=>e.layer+e.number)).size).toBe(220)
    for (const t of Object.values(prototypes).flat()) for (const s of t.scenarios)
      expect(s.expected + s.actual).not.toMatch(forbidden)
    for (const e of calendar) {
      const m=bulletin(e)
      expect(m.title + m.body).not.toMatch(bulletinForbidden)
      expect(m.body).toContain(prototypes[e.layer][e.number-1].scenarios[e.variant].actual)
    }
  })
  it('每种持续长度均可产生，日期、盘中柱与公布时段由种子确定', () => {
    for (const [layer,min,max] of [['company',1,3],['industry',3,7],['macro',7,20]] as const) {
      const pool=calendar.filter(e=>e.layer===layer)
      expect(new Set(pool.map(e=>e.durationDays))).toEqual(new Set(Array.from({length:max-min+1},(_,i)=>min+i)))
      expect(new Set(pool.map(e=>Math.floor((e.triggerTick%TICKS)/BARS_PER_DAY))).size).toBe(5)
      expect(new Set(pool.filter(e=>e.session==='盘中').map(e=>e.triggerTick%BARS_PER_SESSION)).size).toBeGreaterThan(5)
      expect(pool.every(e=>Math.floor(e.triggerTick/TICKS)===e.week)).toBe(true)
    }
  })
  it('每根报价柱验收到达当刻的快讯与未读状态，包括所有盘前、盘中、盘后', () => {
    const g=create()
    const due=calendar.filter(e=>e.week<12)
    let count=0
    while(g.week<12) {
      const tick=clock(g), before=g.inbox.length
      next(g)
      const arrived=g.inbox.slice(before).filter(m=>m.category==='market' && m.event)
      const expected=due.filter(e=>e.triggerTick===tick)
      expect(arrived.map(m=>m.title)).toEqual(expected.map(e=>bulletin(e).title))
      for(const [i,m] of arrived.entries()){
        const e=expected[i]
        expect(m.read).toBe(false)
        expect(m.postedAt).toContain(calendarAt(e.week,tick%TICKS,e.session==='盘后'))
      }
      count+=arrived.length
    }
    expect(count).toBe(due.length)
  })
  it.each(['company','industry','macro'] as const)('%s冲击从首根可交易柱开始，只覆盖约定交易日，日冲击先重后轻', layer => {
    const g=create(), example=calendar.find(e=>e.layer===layer && e.durationDays>1)!
    // 周末最后一个日盘收盘；日盘资产到下周，夜盘资产在当晚兑现。
    const e={...example,week:0,triggerTick:TICKS-BARS_PER_SESSION-1,session:'盘后' as const}
    for(const category of ['cn','global','comm'] as const) {
      const start=firstTradableBar(e,category)
      expect(start).toBe(category==='cn'?TICKS:TICKS-BARS_PER_SESSION)
      let firstJump = 0
      const daily=new Map<number,number>()
      for(let w=0;w<=4;w++) distributeShock(e,category,w,(bar,weight)=>{
        const t=w*TICKS+bar
        if (t === start) firstJump = weight
        expect(t).toBeGreaterThanOrEqual(start)
        expect(isMarketOpen(category,sessionAt(t))).toBe(true)
        daily.set(Math.floor(t/BARS_PER_DAY),(daily.get(Math.floor(t/BARS_PER_DAY))??0)+weight)
      })
      const weights=Array.from(daily.values())
      expect(weights).toHaveLength(e.durationDays)
      expect(weights.reduce((a,b)=>a+b,0)).toBeCloseTo(1,12)
      expect(weights).toEqual([...weights].sort((a,b)=>b-a))
      if(layer==='company')expect(firstJump).toBeCloseTo(.5,12)
    }
    const a=assets.find(a=>eventDrift(e,a)!==0)!
    let multiple=1
    for(let w=0;w<=5;w++){
      const actual=weekPlan(g,a,w,a.price,[e]), base=weekPlan(g,a,w,a.price,[])
      multiple *= actual.steps.reduce((total,step,i)=>total*(1+step)/(1+base.steps[i]),1)
    }
    expect(multiple - 1).toBeCloseTo(eventDrift(e,a),10)
  })
  it('时滞曲线 bell_lagged 与 overshoot_revert 精确守恒累计净冲击', () => {
    const g = create()
    // MAC-16 上海楼市松绑：al1 张江地铁一居带 lagDays=2 且 bell_lagged
    const mac16 = { ...calendar.find(e => e.layer === 'macro' && e.number === 16)!, week: 0, triggerTick: 0, session: '盘前' as const }
    const al1 = assetById.al1
    const barsAl1: number[] = []
    let massAl1 = 0
    for (let w = 0; w <= 5; w++) distributeShock(mac16, al1.category, w, (bar, weight) => {
      barsAl1.push(w * TICKS + bar)
      massAl1 += weight
    }, al1)
    expect(barsAl1[0]).toBeGreaterThanOrEqual(2 * BARS_PER_DAY)
    expect(massAl1).toBeCloseTo(1, 10)

    // IND-12 负油价库容挤压：cm2 原油采用 overshoot_revert（先超调 1.35x 再回补至 1.0x）
    const ind12 = { ...calendar.find(e => e.layer === 'industry' && e.number === 12)!, week: 0, triggerTick: 0, session: '盘前' as const, durationDays: 5 }
    const cm2 = assetById.cm2
    let maxCum = 0, totalCm2 = 0
    for (let w = 0; w <= 2; w++) distributeShock(ind12, cm2.category, w, (_bar, weight) => {
      totalCm2 += weight
      maxCum = Math.max(maxCum, totalCm2)
    }, cm2)
    expect(maxCum).toBeCloseTo(1.35, 6)
    expect(totalCm2).toBeCloseTo(1, 10)
    let mult = 1
    for (let w = 0; w <= 2; w++) {
      const actual = weekPlan(g, cm2, w, cm2.price, [ind12]), base = weekPlan(g, cm2, w, cm2.price, [])
      mult *= actual.steps.reduce((tot, step, i) => tot * (1 + step) / (1 + base.steps[i]), 1)
    }
    expect(mult - 1).toBeCloseTo(eventDrift(ind12, cm2), 9)
  })
  it('Lv.5 托付人物按背景跨周提前最多四日投递主动来信，标题不剧透，公开时刻和价格路径相同',()=>{
    const e=calendar.find(e=>e.week>=1 && e.triggerTick%TICKS<4*BARS_PER_DAY && assets.some(a=>a.category==='cn' && eventDrift(e,a)!==0))!
    const low=create(), high=create()
    low.contacts.r02=5; high.contacts.r02=5
    high.reputation=100
    high.circle=3
    Object.assign(high.contacts,{r01:5,g01:5,g02:5,g03:5,g04:5})
    high.crew=['r01','r02','g01','g02','g03','g04']
    refreshDerivedStats(high)
    expect(high.stats.background).toBe(100)
    // 低背景对照也可正常收信，按实际风声窗口核对同一条预告。
    low.crew=['r02']
    refreshDerivedStats(low)
    const warnings:number[]=[]
    const key = `${e.week}/${e.layer}/r02`
    while(clock(low)<=e.triggerTick){
      const time=clock(high), had=high.warnedEvents?.includes(key), old=high.inbox.length
      next(low);next(high)
      if(!had && high.warnedEvents?.includes(key)){
        const added=high.inbox.slice(old).filter(m=>m.category==='npc' && m.npcId==='r02' && m.title==='陆沉舟 · 圈内风声')
        expect(added).toHaveLength(1)
        expect(added[0].title).not.toContain(e.title)
        warnings.push(time)
      }
    }
    expect(warnings).toEqual([e.triggerTick-4*BARS_PER_DAY])
    expect(low.stats.background).toBeLessThan(50)
    expect(low.warnedEvents).toContain(key)
    expect(high.inbox.filter(m=>m.event?.week===e.week && m.event.layer===e.layer && m.category==='market')).toHaveLength(1)
    expect(high.quotes).toEqual(low.quotes)
  })
  it('分时中途调研包含已公布的余波和未来事件，逐周与真实价格完全一致',()=>{
    const g=create()
    const e=calendar.find(e=>e.layer==='macro' && e.durationDays>=12)!
    while(clock(g)<=e.triggerTick+1)next(g)
    const id=assets.find(a=>eventDrift(e,a)!==0)!.id, initial=g.quotes[id].price
    for(const r of forecast(g,id,5).returns){
      const week=g.week
      while(g.week===week)next(g)
      expect(g.quotes[id].price/initial-1).toBe(r)
    }
  })
  it('旧版存档清除群发前瞻，保留已读历史、仓位和盘中进度',()=>{
    const g=create()
    const first = calendar[0]
    while (clock(g) <= first.triggerTick + 1) next(g)
    const cash=g.cash
    g.inbox.push({id:'m'+g.inbox.length,week:g.week,read:false,category:'market',title:'下周前瞻',body:'价格漂移 +2%',preview:true})
    const raw=JSON.stringify({version:2,game:g},(k,v)=>k==='triggerTick'||k==='durationDays'?undefined:v)
    const restored=loadArchive({getItem:k=>k===SAVE_KEY?raw:null,setItem(){},removeItem(){}}).game!
    expect([clock(restored),restored.cash]).toEqual([clock(g),cash])
    expect(restored.inbox.some(m=>m.title===bulletin(first).title)).toBe(true)
    expect(restored.inbox.filter(m=>m.category==='market').every(m=>!bulletinForbidden.test(m.title+m.body))).toBe(true)
    expect(restored.quotes[assetById.cn1.id].price).toBe(g.quotes.cn1.price)
  })
})
