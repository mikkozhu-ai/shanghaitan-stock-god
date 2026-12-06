import { favorCap, startingFavor } from '../relationships'
import { describe, expect, it } from 'vitest'
import { equipment, places, services } from '../../content/places'
import { cityEvents } from '../../content/cityEvents'
import { approachChance } from '../introductions'
import { sceneList, scenes } from '../../content/scenes'
import { npcById } from '../../content/roster'
import { origins, type OriginId } from '../../content/origins'
import { projectBill } from '../billing'
import { confirmStatement, nextMonth } from '../market'
import { interactNpc, strollPlace } from '../social'
import { createGame } from '../state'
import { eligible, maxEnergy, warningDays } from '../stats'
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
  it('财力门槛提高搭话成功率，并实质放宽红阶人物的背景和资产门槛',()=>{
    const g=create()
    Object.assign(g.stats,{wealth:0,background:40})
    g.cash=15_000_000
    expect(eligible(g,npcById.r01)).toBe(false)
    const base=approachChance(g,npcById.n02)
    g.stats.wealth=100
    expect(eligible(g,npcById.r01)).toBe(true)
    expect(approachChance(g,npcById.n02)).toBeCloseTo(base+.05)
  })
  it('魅力提高初识人情和上限，同一周可重复问话而不直接升亲密',()=>{
    for (const charm of [24,25,50]) {
      const g = create()
      g.stats.charm = charm
      expect(startingFavor(g)).toBe(charm >= 25 ? 2 : 1)
      expect(favorCap(g)).toBe(charm >= 50 ? 4 : 3)
      g.favor.n04=2
      interactNpc(g,'n04',0); interactNpc(g,'n04',0)
      expect(g.relations.n04.visits).toBe(2)
      expect(g.contacts.n04).toBe(1)
    }
  })
  it('魅力折扣在装备与服务的实际扣款和账本中一致',()=>{
    for(const charm of [0,50,100]){
      const g=create(),gear=equipment.find(e=>e.id==='watch')!,service=services.find(s=>s.id==='cfaNight')!
      g.stats.charm=charm
      g.phase='weekend'; g.circle=1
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
  it.each([[14,11],[40,15],[100,23]])('体力%i使精力上限提升到%i且日供回满', (vitality,cap)=>{
    const g=create()
    g.unlockedStatTiers=[]
    g.stats.vitality=vitality;g.energy=0
    expect(maxEnergy(g)).toBe(cap)
    nextMonth(g);confirmStatement(g)
    expect(g.energy).toBe(cap)
  })
})
it('六大城区各自使用独立像素夜景，偶遇事件场景均出自城区图集',()=>{
  expect(places.map(p=>p.scene)).toEqual([scenes.bund.src,scenes.lujiazui.src,scenes.jingan.src,scenes.wutong.src,scenes.zhangjiang.src,scenes.qiantan.src])
  expect(cityEvents.every(e=>sceneList.some(s=>s.src===places.find(d=>d.id===e.districtId)?.scene))).toBe(true)
})
