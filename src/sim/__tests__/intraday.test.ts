import { describe, expect, it } from 'vitest'
import { createGame, reduceGame } from '../state'
import { BARS_PER_DAY, calendarAt, TICKS } from '../calendar'
import { confirmStatement, nextDay, nextMonth, openNextDay, tickMarket } from '../market'
import { assetById } from '../model'
import { addEffect, forecast, weekPlan } from '../prices'
import { loadArchive, recordGame, SAVE_KEY, saveArchive } from '../storage'

const game=()=>createGame({name:'钟宁',age:26,origin:'coder',avatar:'coder_m'},246)
describe('分时交易日',()=>{
  it('16 根分时柱跳过午休，四周组成当月 20 个交易日',()=>{
    expect(TICKS).toBe(160)
    const times=['09:30','09:45','10:00','10:15','10:30','10:45','11:00','11:15','13:00','13:15','13:30','13:45','14:00','14:15','14:30','14:45']
    expect(times.map((_,i)=>calendarAt(0,i).slice(-5))).toEqual(times)
    expect(calendarAt(0,1)).toBe('2008.11.03 周一 09:45')
    expect(calendarAt(3,143,true)).toBe('2008.11.28 周五 15:00')
    // 2011.02 从周二开始，20 个交易日均在二月内。
    const february=27*4
    expect(calendarAt(february,0)).toBe('2011.02.01 周二 09:30')
    expect(calendarAt(february+3,143,true)).toBe('2011.02.28 周一 15:00')
    expect(calendarAt(4,0)).toBe('2008.12.01 周一 09:30')
    expect(calendarAt(823,143,true)).toBe('2025.12.26 周五 15:00')
  })
  it('206 个自然月均有 20 个不重复的工作日，日历与真实星期相符',()=>{
    const dates=new Set<string>()
    for(let month=0;month<206;month++){
      const period=calendarAt(month*4,0).slice(0,7)
      for(let day=0;day<20;day++){
        const stamp=calendarAt(month*4+Math.floor(day/5),day%5*BARS_PER_DAY)
        const [date,weekday]=stamp.split(' ')
        expect(date.slice(0,7)).toBe(period)
        const d=new Date(date.replaceAll('.','-')+'T12:00:00Z').getUTCDay()
        expect(d).toBeGreaterThan(0); expect(d).toBeLessThan(6)
        expect(weekday).toBe('周'+'日一二三四五六'[d]);dates.add(date)
      }
    }
    expect(dates.size).toBe(4120)
  })
  it('全天昨收不变，收盘保留全天涨跌，开盘归零且没有重复定价',()=>{
    const g=game(),q=g.quotes.cn1,open=q.price
    for(let i=0;i<BARS_PER_DAY;i++){openNextDay(g);tickMarket(g);expect(q.open).toBe(open)}
    expect(g.closed).toBe(true)
    expect(q.price/q.open-1).not.toBe(0)
    const close=q.price, count=q.history.length
    openNextDay(g)
    expect(g.tick).toBe(32);expect(g.closed).toBe(false)
    expect([q.price,q.open,q.history.length]).toEqual([close,close,count])
    tickMarket(g);expect(q.open).toBe(close)
  })
  it('连续 160 根价格柱到周末收盘，640 根价格柱恰好结一次账',()=>{
    const g=game()
    for(let i=0;i<4*TICKS;i++){
      expect(g.pendingStatement).toBeNull()
      openNextDay(g);tickMarket(g)
      if((i+1)%TICKS===0)expect([g.week,g.tick,g.closed]).toEqual([Math.floor(i/TICKS),TICKS-1,true])
    }
    expect(g.pendingStatement?.month).toBe(0)
  })
  it('下日与逐柱执行一致，包括跨周和月底；48 点历史不污染前态',()=>{
    let g=game()
    const other=game()
    for(let day=0;day<20;day++){
      const before=[...g.quotes.cn1.history],prev=g
      g=reduceGame(g,{type:'nextDay'})
      for(let bar=0;bar<BARS_PER_DAY;bar++){openNextDay(other);tickMarket(other)}
      openNextDay(other)
      expect(prev.quotes.cn1.history).toEqual(before)
      expect(g).toEqual(other)
    }
    expect(g.quotes.cn1.history).toHaveLength(48)
    expect(g.pendingStatement?.month).toBe(0)
    expect(reduceGame(g,{type:'nextDay'})).toBe(g)
    confirmStatement(g)
    expect([g.week,g.tick,g.closed]).toEqual([4,0,false])
  })
  it('分时随机波动按活跃柱数换算周波动率，固收与 BTC 保留量级差异',()=>{
    const g=game()
    for(const id of ['cn5','fi1','cm4']){
      const asset=assetById[id]
      let squared=0
      for(let seed=1;seed<=32;seed++){
        g.seed=seed
        const {steps}=weekPlan(g,asset,0,asset.price,[])
        const drift=weekPlan(g,{...asset,vol:0},0,asset.price,[]).steps[0]
        for(const step of steps)if(step!==0)squared+=(step-drift)**2
      }
      const dailySigma=Math.sqrt(squared/(32*TICKS)*BARS_PER_DAY)
      const expected=asset.vol/Math.sqrt(5)
      expect(dailySigma/expected).toBeGreaterThan(.94)
      expect(dailySigma/expected).toBeLessThan(1.06)
    }
  })
  it('日内和收盘时预测均逐周兑现，护盘仍以周初为基准',()=>{
    for(const closed of [false,true]){
      const g=game()
      nextDay(g);for(let i=0;i<(closed?16:5);i++)tickMarket(g)
      addEffect(g,'floor','cn1',2)
      const base=g.quotes.cn1.price, prediction=forecast(g,'cn1',3)
      for(const expected of prediction.returns){
        const w=g.week
        while(g.week===w){
          if(g.pendingStatement)confirmStatement(g)
          else if(g.closed)openNextDay(g)
          else tickMarket(g)
        }
        expect(g.quotes.cn1.price/base-1).toBeCloseTo(expected,12)
      }
    }
  })
  it('退休按当前行情结算，一次归档；待确认账单仍可正确归档',()=>{
    for(const monthly of [false,true]){
      const g=game()
      if(monthly)nextMonth(g)
      const retired=reduceGame(g,{type:'retire'})
      expect(retired.ended).toBe(true);expect(retired.week).toBe(g.week)
      expect(retired.bills.length).toBe(Number(monthly))
      expect(reduceGame(retired,{type:'retire'})).toBe(retired)
      expect(recordGame(recordGame(loadArchive(),retired),retired).history).toHaveLength(1)
      expect(g.ended).toBe(false)
    }
  })
  it('T007 四跳周存档换算分时位置、杠杆免息和有效期',()=>{
    const g=game();g.tick=2
    const legacy=JSON.parse(JSON.stringify(g))
    delete legacy.closed
    for(const key of Object.keys(g.quotes)){legacy.quotes[key].steps=[.01,.02,.03,.04];delete legacy.quotes[key].weekOpen}
    legacy.effects=[{id:'probe',assetId:'cn1',start:1,until:9,rate:.01}]
    let raw=JSON.stringify({version:2,game:legacy,history:[]})
    const port={getItem:(key:string)=>key===SAVE_KEY?raw:null,setItem:(_:string,value:string)=>{raw=value},removeItem:()=>{}}
    const a=loadArchive(port)
    expect(a.game?.tick).toBe(72);expect(a.game?.effects[0].until).toBe(356)
    expect(a.game?.quotes.cn1.steps).toHaveLength(TICKS)
    saveArchive(port,a)
    expect(loadArchive(port).game).toEqual(a.game)
  })
})
