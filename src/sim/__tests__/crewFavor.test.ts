import { describe, expect, it } from 'vitest'
import { roster } from '../../content/roster'
import { commissionById, commissionTemplates } from '../../content/commissions'
import { intelTuning } from '../../content/intelTuning'
import { socialRules } from '../../content/social'
import { progressCommissions, resolveBondMail } from '../bonds'
import { settleInvestments } from '../cityEvents'
import { hardshipWeek, resolveHardship } from '../hardship'
import { addSignal, settleSignals } from '../intel/signals'
import { nextDay, openNextSession, tickMarket } from '../market'
import { sequence } from '../rng'
import { replyMail, unlock } from '../mail'
import { clock, hasPassive, passiveAmount, passiveStrength, type Game } from '../model'
import { changeFavor, favorCap, profitHint, recordRelationship, recordTable, recoverFavor, requestCard, setCrew, spendIntroductionFavor, treatMeal, mealPrice } from '../relationships'
import { interactNpc } from '../social'
import { createGame, reduceGame } from '../state'
import { loadArchive, SAVE_KEY } from '../storage'
import { closePosition, feeRate, trade } from '../trading'

const game = () => createGame({origin:'coder',avatar:'coder_m',age:27,name:'李'},7)
const restore = (g: Game, version: number) => loadArchive({getItem:k => k===SAVE_KEY ? JSON.stringify({version,game:g}) : null,setItem(){},removeItem(){}}).game!
function meet(g: Game, id: string) { expect(unlock(g,id)).toBe(true) }
function complete(g: Game) {
  const t = commissionById.cm_xiaoman_retail
  g.commissions = [{id:'test',templateId:t.id,npcId:t.npcId,title:t.title,desc:t.desc,
    issuedWeek:g.week,deadlineWeek:g.week+1,progress:0,target:1,rewardLabel:t.reward.label}]
  progressCommissions(g,{type:'inspectAsset',assetId:'cn1'})
}
function signal(g: Game) {
  return addSignal(g,{source:'npc',sourceId:'n04',assetId:'cn1',direction:1,strength:2,
    confidence:.9,truth:1,from:clock(g),until:clock(g)+1,timingLabel:'本周'})
}

describe('班底与人情',()=>{
  it('数值、触发概率和开关都须入席，数值和概率按五档缩放',()=>{
    const g=game()
    meet(g,'n01'); meet(g,'b01')
    const full=feeRate(g,'cn1')
    expect(hasPassive(g,'stockFees')).toBe(false)
    expect(hasPassive(g,'riskIcons')).toBe(false)
    expect(setCrew(g,['n01','n04','b01'])).toBe(true)
    for(const [i,s] of [.4,.55,.7,.85,1].entries()){
      g.contacts.n01=g.contacts.n04=i+1
      expect(passiveStrength(g,'stockFees')).toBe(s)
      expect(feeRate(g,'cn1')).toBeCloseTo(full*(1-.15*s))
      expect(passiveAmount(g,'coffeeBreak')).toBe(s)
      expect(hasPassive(g,'riskIcons')).toBe(true)
    }
  })
  it('老陈周末、林小满周一按存档随机流触发，不在其他日期加精力',()=>{
    for (const seed of [0,7]) {
      const g=game(); meet(g,'n02'); setCrew(g,['n02','n04'])
      g.contacts.n02=g.contacts.n04=3
      g.energy=0; g.tick=159; g.session='night'; g.rng=seed
      const roll=sequence(seed)
      const weekend=Number(roll.next()<.7)
      tickMarket(g)
      expect(g.phase).toBe('weekend'); expect(g.energy).toBe(4+weekend)
      g.energy=0; g.rng=seed; openNextSession(g)
      expect(g.energy).toBe(2+weekend)
      g.energy=0; nextDay(g); expect(g.energy).toBe(2)
    }
  })
  it('免费整组、空席、月中收费和拒绝无效输入均原子结算',()=>{
    const g=game()
    for(const id of ['n01','n02','n05','n06']) meet(g,id)
    const start=g.energy
    expect(setCrew(g,[...g.crew,'n01'])).toBe(true)
    expect(g.crewEditMonth).toBeUndefined()
    expect(setCrew(g,['n01','n02','n05'])).toBe(true)
    expect(g.energy).toBe(start)
    g.favor.n06=0
    for(const ids of [['n06','n02','n05'],['n02','n02'],['r01'],['n01','n02','n03','n04']]) expect(setCrew(g,ids)).toBe(false)
    expect(g.crew).toEqual(['n01','n02','n05'])
    g.favor.n06=1
    const next=reduceGame(g,{type:'SET_CREW',ids:['n02','n05','n06']})
    expect(next.energy).toBe(start-2); expect(next.favor.n06).toBe(0)
    expect(g.favor.n06).toBe(1); expect(g.crew).toContain('n01')
    next.week=4
    expect(setCrew(next,g.crew)).toBe(true); expect(next.energy).toBe(start-2)
  })
  it('问情报可重复、每次扣费；请客按休市时段、折后价、每周一次结账',()=>{
    for(const phase of ['trading','statement','breakToNight','breakToDay','weekend'] as const){
      const g=game(), before=g.cash, energy=g.energy, price=mealPrice(g,'n04')
      g.phase=phase
      const allowed=phase!=='trading'&&phase!=='statement'
      expect(treatMeal(g,'n04')).toBe(allowed)
      expect(g.cash).toBe(before-(allowed?price:0))
      expect(g.ledger.services).toBe(allowed?price:0)
      expect(g.energy).toBe(energy-Number(allowed)); expect(treatMeal(g,'n04')).toBe(false)
      if(allowed){
        interactNpc(g,'n04',0); interactNpc(g,'n04',0); interactNpc(g,'n04',0)
        expect(g.energy).toBe(energy-3); expect(g.favor.n04).toBe(0)
        expect(g.relations.n04.visits).toBe(3); expect(g.contacts.n04).toBe(2)
      }
    }
  })
  it('班底、普通、集齐十二人的恢复时点独立，魅力、来信、引荐、牌桌均遵守上限',()=>{
    const g=game()
    g.stats.charm=50; meet(g,'n08')
    expect(g.favor.n08).toBe(2); expect(favorCap(g)).toBe(4)
    expect(spendIntroductionFavor(g,'n08')).toBe(true); expect(spendIntroductionFavor(g,'n08')).toBe(false)
    const m=g.inbox.at(-1)!
    replyMail(g,m.id,'study'); replyMail(g,m.id,'study'); expect(g.favor.n08).toBe(1)
    g.favor.n04=0; g.week=2; recoverFavor(g)
    expect(g.favor.n04).toBe(1); expect(g.favor.n08).toBe(1)
    g.week=6; recoverFavor(g); expect(g.favor.n08).toBe(2)
    for(const n of roster.filter(n=>n.tier==='normal'&&!g.contacts[n.id])) meet(g,n.id)
    g.week=6+socialRules.collectionWeeks; recoverFavor(g); expect(g.favor.n08).toBe(3)
    recordTable(g,['n04','n08'],['n08']); recordTable(g,['n08'],['n08'])
    expect(g.favor.n08).toBe(4); expect(g.relations.n08.visits).toBe(2)
    changeFavor(g,'n08',-2); recordTable(g,['n08'],['n08']); expect(g.favor.n08).toBe(2)
    g.week++; recordTable(g,['n08'],['n08']); expect(g.favor.n08).toBe(3)
  })
  it('委托可提前完成，朋友须凭三条不同情报盈利，拆单平仓不重复计数',()=>{
    const g=game(); signal(g); trade(g,'cn1','long',1,.25); g.quotes.cn1.price*=1.1
    closePosition(g,'cn1'); complete(g); expect(g.contacts.n04).toBe(1)
    for(let i=0;i<3;i++) recordRelationship(g,'n04','visit')
    expect(g.contacts.n04).toBe(3); expect(profitHint(g,'n04')).toContain('0/3')
    for (let i=1;i<=3;i++) {
      const s=signal(g)
      expect(trade(g,'cn1','long',1,.25)).toBe(true)
      expect(g.positions.cn1.signalId).toBe(s.id)
      g.quotes.cn1.price*=1.1
      closePosition(g,'cn1',false,false,1)
      closePosition(g,'cn1')
      expect(profitHint(g,'n04')).toContain(i+'/3')
      expect(g.contacts.n04).toBe(i===3?4:3)
      expect(profitHint(restore(g,5),'n04')).toBe(profitHint(g,'n04'))
    }
    expect(g.contacts.n04).toBe(4); expect(g.bondStoriesSent).toEqual(['n04:2','n04:3','n04:4'])
    g.favor.n04=0; complete(g); expect(g.favor.n04).toBe(3)
    meet(g,'n01'); for(let i=0;i<3;i++)recordRelationship(g,'n01','visit')
    const m=g.inbox.find(m=>m.bondStoryKey==='n01:2')!
    const before=g.favor.n01
    expect(resolveBondMail(g,m,'treat')).toBe(true); expect(g.favor.n01).toBe(before+1); expect(g.contacts.n01).toBe(2)
  })
  it('说中且按该条开仓才回礼，月内最多一次，提前平仓按实际损益算',()=>{
    const g=game(); g.favor.n04=0
    for(const [month,win] of [[0,false],[0,true],[0,true],[1,true]] as const){
      g.week=month*4
      const s=signal(g); trade(g,'cn1','long',1,.25)
      g.quotes.cn1.price*=win?1.08:.9; closePosition(g,'cn1'); g.quotes.cn1.price=s.startPrice!*1.1
      for (let i=0; i<intelTuning.maxActiveSignals; i++) {
        addSignal(g,{source:'news',assetId:'cn2',direction:1,strength:1,confidence:1,truth:1,from:clock(g),until:clock(g)+1})
      }
      settleSignals(g,clock(g)+1)
      expect(s.result).toBe('hit'); expect(g.favor.n04).toBe(win?month+1:0)
    }
  })
  it('36 位均有委托；六位专属卡花费、替换及十二周间隔',()=>{
    expect(new Set(commissionTemplates.map(t=>t.npcId)).size).toBe(roster.length)
    for(const n of roster.filter(n=>n.unlockedCardId)){
      const g=game(); g.contacts[n.id]=2; g.favor[n.id]=3
      expect(requestCard(g,n.id)).toBe(false)
      g.contacts[n.id]=3; g.inventory=['fee','coffee','gossip']
      expect(requestCard(g,n.id)).toBe(true); expect(g.pendingCard).toBe(n.unlockedCardId)
      const next=reduceGame(g,{type:'REPLACE_CARD',slot:1})
      expect(next.inventory[1]).toBe(n.unlockedCardId); expect(next.favor[n.id]).toBe(0)
      next.favor[n.id]=3; next.week=11; expect(requestCard(next,n.id)).toBe(false)
      next.week++; expect(requestCard(next,n.id)).toBe(true)
    }
  })
})

describe('难关与迁移',()=>{
  function hardship(){
    const g=game(); g.contacts.n04=4; g.relations.n04.friendWeek=0
    g.week=socialRules.hardshipWait-1; hardshipWeek(g); expect(g.hardship).toBeUndefined()
    g.week++; g.socialPrices.cn1=Array(4).fill(g.quotes.cn1.price*1.2)
    hardshipWeek(g); return g
  }
  it.each(['full','half','decline'])('处理 %s，读档不会重复扣款或归还',choice=>{
    const g=hardship(), id=g.hardship!.mailId
    const principal=socialRules.hardship.normal*(choice==='full'?1:choice==='half'?.5:0)
    g.cash=0
    if(principal) expect(resolveHardship(g,id,choice)).toBe(false)
    g.cash=100000; expect(resolveHardship(g,id,choice)).toBe(true); expect(resolveHardship(g,id,choice)).toBe(false)
    expect(g.cash).toBe(100000-principal); expect(g.hardship).toBeUndefined()
    expect(g.contacts.n04).toBe(choice==='full'?5:4)
    if(choice!=='full') expect(g.relations.n04.retryWeek).toBe(g.week+(choice==='half'?16:24))
    if(!principal) { expect(g.favor.n04).toBe(0); return }
    const payouts = new Set<number>()
    for(const hash of [0,2,123456789,0xffffffff]){
      const next=restore(g,4); next.pendingInvestments[0].hash=hash
      next.week+=9; settleInvestments(next); expect(next.cash).toBe(g.cash)
      next.week++; settleInvestments(next); const returned=next.cash-g.cash
      payouts.add(returned)
      expect(choice==='half'?[principal]:[principal*.5,Math.round(principal*1.1)]).toContain(returned)
      expect(next.inbox.at(-1)?.title).toContain('借款归还')
      settleInvestments(next); expect(next.cash).toBe(g.cash+returned)
    }
    expect(payouts.size).toBe(choice==='full'?2:1)
  })
  it('v3 按人脉得分补齐班底、人情和已达条件，删除旧限制，v4 往返保留进度',()=>{
    const g=game(); Object.assign(g.contacts,{r01:4,g01:3,b01:2,n01:5})
    Object.assign(g,{npcCooldown:{n04:4},npcMeetCounts:{}})
    const next=restore(g,3)
    expect(next.crew).toEqual(['r01','g01','n01']); expect(next.favor.b01).toBe(1); expect(next.favor.r01).toBe(2)
    expect(next.relations.r01).toMatchObject({visits:3,commission:true,friendWeek:g.week})
    for (const id of ['r01','n01']) expect(profitHint(next,id)).toContain('3/3')
    expect(next.relations.n01.helped).toBe(true)
    expect(next).not.toHaveProperty('npcCooldown'); expect(next).not.toHaveProperty('npcMeetCounts')
    expect(restore(next,4).contacts).toEqual(next.contacts)
  })
})
