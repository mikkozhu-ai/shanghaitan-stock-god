import { describe, expect, it } from 'vitest'
import { assets } from '../../content/assets'
import { fieldDirections } from '../../content/fieldNotes'
import { venueById } from '../../content/places'
import { npcById, roster } from '../../content/roster'
import { attendCalendar } from '../calendarVisit'
import { calendarFor } from '../cityCalendar'
import { fieldAccuracy, observe } from '../fieldResearch'
import { approach, approachChance, attendDinner, dinnerRates, expireDinners, introduce, scheduleOf, whoIsAt } from '../introductions'
import { openNextSession } from '../market'
import { clock, type Game } from '../model'
import { atStop, equip, stopTick, tradingReason, type Stop } from '../outingClock'
import { strollPlace, venueAvailability } from '../social'
import { createGame, reduceGame, type Command } from '../state'
import { eventsAt } from '../worldEvents'
const game = () => createGame({origin:'coder',name:'林',age:27,avatar:'coder_m'},7)
function arrive(g: Game, s: Stop, week = g.week) {
  g.week = week; g.tick = stopTick(0,s); g.closed = true
  g.phase = s.slot === 'weekend' ? 'weekend' : s.slot === 'dawn' ? 'breakToDay' : 'breakToNight'
  g.session = g.phase === 'breakToNight' ? 'day' : 'night'
}
describe('休市外出', () => {
  it('盘中所有外出入口统一拒绝，打电话可行', () => {
    const g = game(), id = g.crew[0]
    const commands: Command[] = [
      { type:'STROLL_PLACE',placeId:'bund',activityId:'teaTalk' },{ type:'APPROACH',venueId:'teaTalk',npcId:'n02' },
      { type:'ATTEND_DINNER',venueId:'teaTalk',npcId:'p01',topic:0 },{ type:'OBSERVE',id:'boxes' },
      { type:'ATTEND_CALENDAR',id:'0-0' },{ type:'START_MINIGAME',kind:'ktv',tier:'normal' },
      { type:'START_MINIGAME',kind:'table' },{ type:'TREAT_MEAL',npcId:id },
      { type:'STROLL_PLACE',placeId:'jingan',activityId:'coat' },
    ]
    for (const cmd of commands) {
      const next = reduceGame(g,cmd)
      expect([next.notice,next.energy,next.cash,next.rng]).toEqual([tradingReason,g.energy,g.cash,g.rng])
    }
    expect(reduceGame(g,{type:'INTERACT_NPC',npcId:id,topicIndex:0}).signals.length).toBeGreaterThan(0)
  })
  it('凌晨出门只扣一次；手表可免，换下之后仍以出门时为准', () => {
    for (const watch of [false,true]) {
      const g = game()
      arrive(g,{day:1,slot:'dawn',venueId:'training'})
      if (watch) { g.equipment.push('watch'); equip(g,'watch') }
      observe(g,'boxes'); observe(g,'oil')
      g.energy = 0; g.pendingCityEvent = null
      openNextSession(g)
      expect(g.energy).toBe(watch ? 2 : 1)
      expect(g.outing.sleepless).toBe(false)
    }
  })
  it('52 个标的各有一个方向，每周轮换，场景及行头精度正确', () => {
    expect(fieldDirections.flatMap(d => d.assets).sort()).toEqual(assets.map(a => a.id).sort())
    expect(fieldDirections.every(d => d.notes.length === 5)).toBe(true)
    const g = game(), d = fieldDirections.find(d => d.id === 'cards')!
    g.phase = 'weekend'; g.stats.ability = 0
    expect(fieldAccuracy(g,d)).toBe(.6)
    g.stats.ability = 100
    expect(fieldAccuracy(g,d)).toBe(.85)
    g.outing.worn.carry = 'loupe'
    expect(fieldAccuracy(g,d)).toBe(.95)
    observe(g,d.id); const first = g.signals.at(-1)!
    observe(g,d.id); expect(g.signals.at(-1)).toBe(first)
    g.week++; observe(g,d.id); expect(g.signals.at(-1)!.assetId).not.toBe(first.assetId)
  })
  it('每人两次工作日和一次周末，常驻城区、营业时段和低卡圈层均匹配', () => {
    const g = game()
    for (const n of roster) {
      const week = scheduleOf(g,n.id)
      expect(week).toHaveLength(3)
      expect(week).toEqual(scheduleOf({seed:g.seed},n.id))
      for (const s of week) {
        expect(venueById[s.venueId].hours).toContain(s.slot)
        if (['normal','blue'].includes(n.tier)) expect(venueById[s.venueId].circle).toBeLessThanOrEqual(1)
        arrive(g,s); expect(whoIsAt(g,s.venueId).map(p => p.id)).toContain(n.id)
      }
    }
  })
  it('搭话检定、失败按人锁一周', () => {
    for (const [rng,ok] of [[7,true],[1,false]] as const) {
      const g = game(), id = 'n02', s = scheduleOf(g,id)[0]
      arrive(g,s); g.rng=rng; g.circle=1
      const rate=approachChance(g,npcById[id])
      approach(g,s.venueId,id)
      expect(!!g.contacts[id]).toBe(ok)
      if (!ok) {
        const energy=g.energy; approach(g,s.venueId,id); expect(g.energy).toBe(energy); expect(g.outing.failed[id]).toBe(g.week)
        expect(g.outing.familiar[id]).toBe(1); expect(approachChance(g,npcById[id])).toBeCloseTo(rate+.15)
        expect(g.lastStroll?.lines?.people).toContain('混了个脸熟，下次 +15%')
        g.week++; g.rng=7; approach(g,s.venueId,id)
        expect(g.contacts[id]).toBe(1); expect(g.outing.familiar[id]).toBeUndefined()
      }
    }
  })
  it('魅力15无加成首次搭话至少20%，脸熟封顶90%',()=>{
    const g=game(); g.crew=[]; g.stats.charm=15
    expect(approachChance(g,npcById.n02)).toBeGreaterThanOrEqual(.2)
    g.outing.familiar.n02=10; expect(approachChance(g,npcById.n02)).toBe(.9)
  })
  it('大户室能力40，托同圈朋友引荐并赴约结识陈景行',()=>{
    const g=game(); g.circle=1; g.stats.ability=40
    g.contacts.n03=3; g.favor.n03=2
    introduce(g,'n03','p05')
    const dinner=g.outing.dinners[0]
    expect(dinner,g.notice).toMatchObject({host:'n03',target:'p05'})
    expect(g.favor.n03).toBe(0)
    arrive(g,dinner,dinner.week); g.rng=0
    attendDinner(g,dinner.venueId,'p05',0)
    expect(g.contacts.p05).toBe(1); expect(g.favor.n03).toBe(0)
    expect(g.outing.dinners).toHaveLength(0)
  })
  it('引荐饭局三话题、八周冷却和爽约损失', () => {
    for (const topic of [0,1,2,-1]) {
      const g = game(), host = 'n03', id = 'p05'
      g.cash=1e8; g.circle=3; g.stats.ability=100; g.stats.background=100; g.stats.wealth=100; g.milestones.techProfit=1e7
      g.contacts[host]=3; g.favor[host]=3; g.stats.charm=100
      introduce(g,host,id)
      const d = g.outing.dinners[0]
      expect(d,g.notice).toBeDefined(); expect(g.favor[host]).toBe(1)
      arrive(g,d,d.week)
      if (topic === -1) { const rep=g.reputation; expireDinners(g); expect(g.reputation).toBe(rep-1); expect(g.favor[host]).toBe(0); continue }
      const rates = dinnerRates(g,host,id)
      expect(rates.every(r => r <= .9)).toBe(true)
      g.rng = topic === 1 ? 4 : 0
      attendDinner(g,d.venueId,id,topic)
      expect(g.outing.dinners).toHaveLength(0)
      if (topic === 1) expect(g.outing.cooling[id]).toBe(g.week+8)
      else expect(g.contacts[id]).toBe(1)
    }
  })
  it('日历可复现、预告领先真实事件不超过一周、同一时段只能参加一次', () => {
    const g=game()
    for (let w=0;w<12;w++) {
      const entries=calendarFor(g.seed,w)
      expect(entries).toEqual(calendarFor(g.seed,w)); expect(entries.length).toBeGreaterThanOrEqual(2); expect(entries.length).toBeLessThanOrEqual(4)
      for (const e of entries.filter(e => e.event)) {
        arrive(g,e,w); expect(atStop(g,e)).toBe(true)
        expect(eventsAt(g.seed,e.event!.week)).toContainEqual(e.event)
        expect(e.event!.triggerTick-clock(g)).toBeGreaterThan(0)
        expect(e.event!.triggerTick-clock(g)).toBeLessThanOrEqual(160)
        g.energy=5; g.outing.attended={}; attendCalendar(g,e.id); attendCalendar(g,e.id)
        expect(g.energy).toBe(4)
      }
    }
  })
  it('休整按周限次，原隐藏地点按圈层开放', () => {
    const g=game(); g.phase='weekend'; g.energy=1
    strollPlace(g,'wutong','alleyWonton'); strollPlace(g,'wutong','alleyWonton')
    expect(g.energy).toBe(2)
    expect(venueAvailability(g,venueById.juluGallery).available).toBe(false)
    g.circle=2; expect(venueAvailability(g,venueById.juluGallery).available).toBe(true)
  })
})
