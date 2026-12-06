import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { commissionById } from '../../content/commissions'
import { fieldDirections } from '../../content/fieldNotes'
import { equipment, venueById } from '../../content/places'
import { roster, npcById } from '../../content/roster'
import { progressCommissions } from '../bonds'
import { calendarFor } from '../cityCalendar'
import { attendCalendar } from '../calendarVisit'
import { fieldAccuracy } from '../fieldResearch'
import { approach, approachChance, approachReason, dinnerRates, scheduleOf, whoIsAt } from '../introductions'
import { equip, stopTick, type Stop } from '../outingClock'
import type { Game } from '../model'
import { treatMeal } from '../relationships'
import { gearPrice, strollPlace, venueAvailability } from '../social'
import { createGame } from '../state'
import { SAVE_KEY, loadArchive } from '../storage'
import { venueXp } from '../venueTraining'

const game = () => createGame({origin:'coder',name:'林',age:27,avatar:'coder_m'},7)
it('十二件行头的美术路径均为 128×128 PNG',()=>{
  expect(equipment).toHaveLength(12)
  for (const item of equipment) {
    const png = readFileSync('public/' + item.art)
    expect(png.subarray(1,4).toString(),item.id).toBe('PNG')
    expect([png.readUInt32BE(16),png.readUInt32BE(20)],item.id).toEqual([128,128])
  }
})

function wear(g:Game,id:string) { if (!g.equipment.includes(id)) g.equipment.push(id); equip(g,id) }
function arrive(g:Game,s:Stop) {
  g.phase=s.slot==='dawn'?'breakToDay':s.slot==='weekend'?'weekend':'breakToNight'
  g.closed=true; g.tick=stopTick(0,s); g.session=s.slot==='evening'?'day':'night'
}
const restore = (g:Game,version:number) => loadArchive({getItem:k=>k===SAVE_KEY?JSON.stringify({game:g,version}):null,setItem(){},removeItem(){}}).game!

it('v4 保留旧属性、人脉与购入物，最贵者自动穿戴；v5 再读保留选择和周进度',()=>{
  const g=game(); g.stats.ability=43; g.equipment=equipment.map(e=>e.id)
  Object.assign(g,{traits:['trusted'],weekendSpecials:[1],districtFamiliarity:{bund:30}})
  const next=restore(g,4)
  expect(next.outing.worn).toEqual({clothing:'coat',accessory:'watch',carry:'case'})
  expect(next.contacts).toEqual(g.contacts); expect(next.stats.ability).toBe(43); expect(next.equipment).toEqual(g.equipment)
  for(const key of ['traits','weekendSpecials','districtFamiliarity']) expect(next).not.toHaveProperty(key)
  Reflect.deleteProperty(next.outing,'familiar')
  expect(restore(next,5).outing.familiar).toEqual({})
  next.outing.familiar={n02:2}
  next.outing.failed.n02=0; next.outing.worn.clothing='shoes'
  const saved=restore(next,5)
  expect(saved.outing).toEqual(next.outing); expect(scheduleOf(saved,'n02')).toEqual(scheduleOf(g,'n02'))
})

it('西装与风衣互斥，休市可换；跑鞋、腕带和耳机只改指定修炼',()=>{
  const g=game(); g.phase='weekend'
  const rate=approachChance(g,npcById.n02), dinner=dinnerRates(g,'n04','p01')[0]
  wear(g,'coat'); expect(approachChance(g,npcById.n02)).toBeCloseTo(rate+.08)
  wear(g,'suit'); expect(approachChance(g,npcById.n02)).toBe(rate); expect(dinnerRates(g,'n04','p01')[0]).toBeCloseTo(dinner+.1)
  g.phase='trading'; equip(g,'coat'); expect(g.outing.worn.clothing).toBe('suit')
  g.phase='weekend'; const v=venueById.training, raw=v.xp.vitality!
  wear(g,'shoes'); expect(venueXp(g,v).vitality).toBe(Math.round(raw*1.25))
  wear(g,'band'); g.weeklyTraining.vitality=1; expect(venueXp(g,v).vitality).toBe(Math.round(raw*1.25*.8))
  g.weeklyTraining.vitality=2; expect(venueXp(g,v).vitality).toBe(Math.round(raw*1.25*.3))
  wear(g,'headphones'); expect(venueXp(g,venueById.cfaNight).ability).toBe(Math.round(venueById.cfaNight.xp.ability!*1.2))
})

it('公文包、放大镜只加对应方向；卡夹的实际扣款和场所显示相符',()=>{
  const g=game(); g.phase='weekend'; g.stats.ability=40
  for(const item of ['case','loupe']){
    wear(g,item)
    for(const d of fieldDirections){
      const bonus=item==='case'?['lujiazui','bund'].includes(d.district):d.district==='wutong'||d.id==='cards'
      expect(fieldAccuracy(g,d)).toBeCloseTo(.7+Number(bonus)*.1)
    }
  }
  g.stats.charm=0; wear(g,'wallet'); const cash=g.cash
  const price=venueAvailability(g,venueById.teaTalk).price
  expect(price).toBe(Math.round(venueById.teaTalk.price*.9)); strollPlace(g,'bund','teaTalk'); expect(g.cash).toBe(cash-price)
})

it('金笔加委托声望，胸针按概率加实际人情，球拍只奖励运动现场熟人',()=>{
  const rewards=(id:string)=>{
    const g=game(); g.phase='weekend'; wear(g,id)
    const t=commissionById.cm_xiaoman_retail
    g.commissions=[{id:'task',templateId:t.id,npcId:t.npcId,title:t.title,desc:t.desc,issuedWeek:0,deadlineWeek:1,progress:0,target:1,rewardLabel:t.reward.label}]
    progressCommissions(g,{type:'inspectAsset',assetId:'cn1'})
    g.favor.n04=0; g.rng=7; treatMeal(g,'n04')
    return [g.reputation,g.favor.n04]
  }
  const pen=rewards('pen'), brooch=rewards('brooch')
  expect(pen[0]).toBe(brooch[0]+1); expect(brooch[1]).toBe(pen[1]+1)
  const sport=(racket:boolean)=>{
    const g=game(); g.circle=4
    const guest=roster.flatMap(n=>scheduleOf(g,n.id).map(s=>({id:n.id,s}))).find(({s})=>venueById[s.venueId].exercise)!
    arrive(g,guest.s); g.contacts={ [guest.id]:1 }; g.favor[guest.id]=0
    if (racket) wear(g,'racket')
    const v=venueById[guest.s.venueId]; strollPlace(g,v.districtId,v.id); return g.favor[guest.id]
  }
  expect(sport(false)).toBe(1); expect(sport(true)).toBe(2)
})

it('同一时段的两场活动互斥、促销实价七折、半马须当期日历',()=>{
  const g=game(); g.circle=4
  const entries=Array.from({length:32},(_,w)=>calendarFor(g.seed,w)).flat()
  const a=entries.find(x=>x.kind!=='marathon' && entries.some(y=>x.week===y.week && x.slot===y.slot && x.day===y.day && x.id!==y.id))!
  const b=entries.find(y=>a.week===y.week && a.slot===y.slot && a.day===y.day && a.id!==y.id)!
  g.week=a.week; arrive(g,a); attendCalendar(g,a.id); const count=g.venueLog.strollCount
  attendCalendar(g,b.id); expect(g.venueLog.strollCount).toBe(count); expect(g.outing.attended[g.tick]).toBe(a.id)
  const sale=entries.find(x=>x.kind==='sale')!
  g.week=sale.week; arrive(g,sale); g.outing.attended={}; g.pendingCityEvent=null
  const item=equipment.find(e=>e.shopId===sale.venueId)!
  const price=gearPrice(g,item); attendCalendar(g,sale.id); expect(gearPrice(g,item)).toBe(Math.round(price*.7))
  g.week=1; g.phase='weekend'; g.stats.vitality=90; expect(venueAvailability(g,venueById.halfMarathon).reason).toContain('日历')
})

it('沙龙实际增加三到四位来客，现场搭话失败仍能重试',()=>{
  const g=game(); g.circle=4; g.energy=8; g.cash=1e7
  const party=Array.from({length:36},(_,w)=>calendarFor(g.seed,w)).flat().find(e=>
    e.kind==='social' && e.guests.some(id=>npcById[id].tier==='normal' && !g.contacts[id]))!
  g.week=party.week; arrive(g,party)
  const regular=whoIsAt(g,party.venueId)
  attendCalendar(g,party.id)
  const present=whoIsAt(g,party.venueId)
  expect(present.length-regular.length).toBe(party.guests.length)
  expect([3,4]).toContain(party.guests.length)
  const target=party.guests.find(id=>!approachReason(g,party.venueId,id))!
  expect(target).toBeDefined()
  g.rng=1; approach(g,party.venueId,target)
  expect(g.contacts[target]).toBeUndefined(); expect(approachReason(g,party.venueId,target)).toBe('')
})
