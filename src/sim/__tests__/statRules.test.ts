import { describe, expect, it } from 'vitest'
import { equipment, places, services } from '../../content/places'
import { events } from '../../content/events'
import { sceneList, scenes } from '../../content/scenes'
import { npcById } from '../../content/roster'
import { origins, type OriginId } from '../../content/origins'
import { projectBill } from '../billing'
import { confirmStatement, nextMonth } from '../market'
import { interactNpc, strollPlace } from '../social'
import { createGame } from '../state'
import { eligible, encounterChance, maxEnergy, warningDays } from '../stats'
import { buyHome, feeRate, trade, weeklyInterest } from '../trading'

const create = (origin:OriginId='coder')=>createGame({origin,avatar:'coder_m',age:30,name:'林'},41)
describe('五维属性的独立效果',()=>{
  it('每25点背景延长一个交易日的消息窗口',()=>{
    const g=create()
    for(const [points,days] of [[0,0],[24,0],[25,1],[50,2],[75,3],[100,4]]){
      g.stats.background=points
      expect(warningDays(g)).toBe(days)
    }
  })
  it.each(['coder','broker','host','retiree','prodigy'] as const)('%s 月薪、浮动收入和养老金计入能力及任职年限且有上限',origin=>{
    const g=create(origin)
    for(const months of [0,12,60,120]){
      g.week=months*4
      g.stats.ability=0
      const base=projectBill(g).salary
      if(origin!=='host')expect(base).toBe(origins[origin].income)
      for(const ability of [25,100]){
        g.stats.ability=ability
        const years=Math.min(5,months/12)
        const mult=Math.min(2,1+(ability/100)*(0.40+years*0.04))
        expect(projectBill(g).salary).toBe(Math.round(base*mult))
      }
    }
    // 任职年限加成在第 5 年封顶，10 年不再继续上涨（host 基础月收入按月浮动，除外）
    if(origin!=='host'){
      g.stats.ability=100
      g.week=60*4
      const y5=projectBill(g).salary
      g.week=120*4
      expect(projectBill(g).salary).toBe(y5)
    }
  })
  it('财力提高偶遇率，并实质放宽红阶人物的背景和资产门槛',()=>{
    const g=create()
    Object.assign(g.stats,{wealth:0,background:40})
    g.cash=15_000_000
    expect(eligible(g,npcById.r01)).toBe(false)
    expect(encounterChance(g)).toBe(.4)
    g.stats.wealth=100
    expect(eligible(g,npcById.r01)).toBe(true)
    expect(encounterChance(g)).toBeCloseTo(.9)
  })
  it('魅力独立决定亲密增长，35点起可加速，70点起每次增加两点直至满级',()=>{
    const g=create()
    function gains(charm:number){
      const result=new Set<number>()
      for(let i=0;i<64;i++){
        g.stats.charm=charm;g.energy=1;g.contacts.n04=1;delete g.npcCooldown.n04;delete g.npcMeetCounts?.n04
        interactNpc(g,'n04',0)
        result.add(g.contacts.n04-1)
      }
      return [...result].sort()
    }
    expect(gains(34)).toEqual([1])
    expect(gains(35)).toEqual([1,2])
    expect(gains(70)).toEqual([2])
  })
  it('魅力折扣在装备与服务的实际扣款和账本中一致',()=>{
    for(const charm of [0,50,100]){
      const g=create(),gear=equipment.find(e=>e.id==='watch')!,service=services.find(s=>s.id==='cfaNight')!
      g.stats.charm=charm
      const before=g.cash, factor=(1-charm*.0025)*(charm>=75?.85:1)
      strollPlace(g,'qiantan',gear.id)
      g.pendingCityEvent=null
      strollPlace(g,service.districtId,service.id)
      expect(g.ledger.equipment).toBe(Math.round(gear.price*factor))
      expect(g.ledger.services).toBe(Math.round(service.price*factor))
      expect(before-g.cash).toBe(g.ledger.equipment+g.ledger.services)
    }
  })
  it('满魅力的佣金、融资、融券与按揭利息均减三成',()=>{
    const g=create()
    g.cash=3e6
    buyHome(g,'al1',true);trade(g,'cn1','long',3,.1);trade(g,'cn2','short',2,.1)
    const costs=()=>[feeRate(g,'cn1'),feeRate(g,'cn2',true),weeklyInterest(g,g.positions.cn1),
      weeklyInterest(g,g.positions.cn2),projectBill(g).mortgage-projectBill(g).principal]
    g.stats.charm=0
    const base=costs()
    g.stats.charm=100
    costs().forEach((cost,i)=>expect(cost).toBeCloseTo(base[i]*.7,9))
    g.stats.background=g.stats.ability=100
    costs().forEach((cost,i)=>expect(cost).toBeCloseTo(base[i]*.7,9))
  })
  it.each([[14,12],[40,17],[100,29]])('体力%i使精力上限提升到%i且日供回满', (vitality,cap)=>{
    const g=create()
    g.stats.vitality=vitality;g.energy=0
    expect(maxEnergy(g)).toBe(cap)
    nextMonth(g);confirmStatement(g)
    expect(g.energy).toBe(cap)
  })
})
it('六大城区各自使用独立像素夜景，偶遇事件场景均出自城区图集',()=>{
  expect(places.map(p=>p.scene)).toEqual([scenes.bund.src,scenes.lujiazui.src,scenes.jingan.src,scenes.wutong.src,scenes.zhangjiang.src,scenes.qiantan.src])
  expect(events.every(e=>sceneList.some(s=>s.src===e.scene))).toBe(true)
})
