import { describe, expect, it } from 'vitest'
import { assets } from '../../data/assets'
import { properties } from '../../data/properties'
import { createV3Game, reduceGame } from '../gameReducer'
import { generateMacro, timelineDate, TOTAL_WEEKS } from '../macro'
import { compareHands, deal, deck, drawActionCards, evaluateHand, replaceCard, type Card } from '../poker'
import { emptyArchive, loadArchive, SAVE_KEY, saveArchive, type StoragePort } from '../storage'
import type { Game, OriginId, PokerActionCard } from '../../types/game'
import { equity, interestRate, quote } from '../trading'

const hand=(...cards:Card[])=>cards
const c=(rank:number,suit:Card['suit']='♠'):Card=>({rank,suit})
const act=(game:Game,action:Parameters<typeof reduceGame>[1])=>reduceGame(game,action).game
const settle=(game:Game)=>game.event ? act(game,{type:'choose',choice:0}) : act(game,{type:'SETTLE_WEEK'})

describe('扎金花规则',()=>{
  it('识别全部六档牌型并按豹子到散牌排序',()=>{
    const hands=[hand(c(4),c(4,'♥'),c(4,'♦')),hand(c(12),c(13),c(14)),hand(c(2),c(5),c(8)),hand(c(2),c(3,'♥'),c(4,'♣')),hand(c(9),c(9,'♥'),c(2)),hand(c(2),c(6,'♥'),c(10,'♣'))]
    expect(hands.map(h=>evaluateHand(h).tier)).toEqual([6,5,4,3,2,1])
    expect(evaluateHand(hand(c(14),c(2,'♥'),c(3,'♣'))).tier).toBe(3)
    expect(evaluateHand(hand(c(14),c(2),c(3))).tier).toBe(5)
    expect(compareHands(hand(c(14),c(13,'♥'),c(12,'♣')),hand(c(9),c(8,'♥'),c(7,'♣')))).toBeGreaterThan(0)
    expect(compareHands(hand(c(14),c(2,'♥'),c(3,'♣')),hand(c(5),c(4,'♥'),c(3,'♣')))).toBeLessThan(0)
  })
  it('标准 52 张无重复发牌，换牌只替换指定位置',()=>{
    expect(deck()).toHaveLength(52)
    for(let seed=1;seed<60;seed++){const cards=deal(seed);expect(cards).toHaveLength(3);expect(new Set(cards.map(x=>`${x.suit}${x.rank}`)).size).toBe(3)}
    const original=deal(22), changed=replaceCard(original,1,999)
    expect(changed[0]).toEqual(original[0]);expect(changed[2]).toEqual(original[2]);expect(changed[1]).not.toEqual(original[1])
  })
  it('普通角色每局换牌一次，男模两次，行动卡立即执行',()=>{
    for(const [origin,max] of [['coder',1],['host',2]] as [OriginId,number][]) {
      let game:Game={...createV3Game(33,{playerName:'玩家',age:24,origin,avatar:'avatar_host.jpg'}),pokerChances:1}
      game=act(game,{type:'OPEN_POKER'})
      for(let i=0;i<max;i++) game=act(game,{type:'EXCHANGE_CARD',index:i%3})
      const before=game.handExchanges
      game=act(game,{type:'EXCHANGE_CARD',index:0})
      expect(game.handExchanges).toBe(before)
      game=act(game,{type:'SHOW_POKER'})
      expect(game.actionCards).toHaveLength(3)
      const beforeCash=game.cash
      game=act(game,{type:'TAKE_ACTION',index:game.actionCards!.findIndex(x=>x.kind==='cash')})
      expect(game.cash).toBeGreaterThanOrEqual(beforeCash)
    }
  })
})

describe('架空宏观与完整人生时间轴',()=>{
  it('同 seed 可复现，不同 seed 洗出不同周期序列，段长在 6–14 月',()=>{
    expect(generateMacro(17)).toEqual(generateMacro(17))
    expect(generateMacro(17).map(x=>x.name)).not.toEqual(generateMacro(18).map(x=>x.name))
    expect(generateMacro(17).every(x=>x.duration>=6&&x.duration<=14)).toBe(true)
    expect(generateMacro(17).at(-1)!.startMonth+generateMacro(17).at(-1)!.duration).toBe(206)
  })
  it('从 2008.11 W1 推进至 2025.12 W4 完赛，年龄从 24 增至 41',()=>{
    expect(TOTAL_WEEKS).toBe(824)
    expect(timelineDate(1)).toMatchObject({year:2008,month:11,weekOfMonth:1})
    expect(timelineDate(824)).toMatchObject({year:2025,month:12,weekOfMonth:4})
    let game=createV3Game(101,{playerName:'陈默',age:24,origin:'coder',avatar:'avatar_coder.jpg'})
    let guard=0;while(!game.result&&guard++<1200)game=settle(game)
    expect(game.week).toBe(824);expect(game.result?.week).toBe(824);expect(game.age).toBe(41)
    expect(game.cash).toBeGreaterThanOrEqual(0);expect(Number.isFinite(equity(game))).toBe(true)
  },30000)
})

describe('出身、资产与现金流',()=>{
  it('四种出身配置真实生效，标的货架共 21 项',()=>{
    const expected={heir:800000,coder:150000,broker:120000,host:80000}
    for(const origin of Object.keys(expected) as OriginId[]){const g=createV3Game(4,{playerName:'测试',age:24,origin,avatar:'avatar_coder.jpg'});expect(g.cash).toBe(expected[origin]);expect(g.origin).toBe(origin)}
    expect(createV3Game(4,{playerName:'x',age:24,origin:'heir',avatar:'avatar_heir.jpg'}).properties?.[0].id).toBe('SHP02')
    expect(assets).toHaveLength(18);expect(properties).toHaveLength(3)
    expect(assets.filter(x=>x.category==='stocks')).toHaveLength(8)
    expect(assets.filter(x=>x.category==='bonds')).toHaveLength(2)
    expect(assets.filter(x=>x.category==='commodities')).toHaveLength(4)
    expect(assets.filter(x=>x.category==='collectibles')).toHaveLength(4)
    for(const origin of Object.keys(expected) as OriginId[]){const g=createV3Game(4,{playerName:'测试',age:24,origin,avatar:'avatar_coder.jpg'});expect(equity(g)).toBe(g.equityHistory[0])}
    const broker=createV3Game(4,{playerName:'券商',age:24,origin:'broker',avatar:'avatar_broker.jpg'})
    const regular=createV3Game(4,{playerName:'码农',age:24,origin:'coder',avatar:'avatar_coder.jpg'})
    expect(quote('maoyun',100,1000,broker).commission).toBe(quote('maoyun',100,1000,regular).commission/2)
    expect(interestRate(broker)).toBe(.003)
  })
  it('按揭扣首付、月租入账、月供扣除、卖出清贷返还净值',()=>{
    let game=createV3Game(5,{playerName:'二代',age:24,origin:'heir',avatar:'avatar_heir.jpg'})
    game=act(game,{type:'BUY_PROPERTY',property:'SHP01',mortgage:true})
    expect(game.cash).toBe(440000);expect(game.properties?.find(item=>item.id==='SHP01')?.loan).toBe(840000)
    const before=game.cash
    for(let i=0;i<4;i++)game=settle(game)
    expect(game.cash).toBeLessThan(before);expect(game.cash).toBeGreaterThan(before-2000)
    const netBefore=equity(game)
    game=act(game,{type:'SELL_PROPERTY',property:'SHP01'})
    expect(game.properties?.some(item=>item.id==='SHP01')).toBe(false);expect(game.properties?.some(item=>item.id==='SHP02')).toBe(true);expect(game.cash).toBeGreaterThan(440000);expect(equity(game)).toBeGreaterThan(0);expect(netBefore).toBeGreaterThan(0)
    const poor=createV3Game(5,{playerName:'码农',age:24,origin:'coder',avatar:'avatar_coder.jpg'})
    expect(act(poor,{type:'BUY_PROPERTY',property:'SHP01',mortgage:true}).cash).toBe(poor.cash)
  })
  it('月底生成收支账单并累积牌局机会且余额不会为负',()=>{
    let game=createV3Game(6,{playerName:'码农',age:24,origin:'coder',avatar:'avatar_coder.jpg'})
    for(let i=0;i<4;i++)game=settle(game)
    expect(game.monthlyReports).toHaveLength(1);expect(game.monthlyReports?.[0].net).toBe(17000);expect(game.pokerChances).toBe(2)
    expect(game.cash).toBeGreaterThanOrEqual(0)
  })
})

describe('行动卡结构与结算副作用',()=>{
  it('三张牌均为结构化数据且包含可读效果说明',()=>{
    const cards=drawActionCards(4,'broker',72)
    expect(cards).toHaveLength(3)
    expect(cards.every(x=>x.id&&x.title&&x.tag&&x.desc&&x.kind)).toBe(true)
  })
  it('种子可复现并能改变出身偏好的标的',()=>{
    expect(drawActionCards(2,'coder',7)).toEqual(drawActionCards(2,'coder',7))
    expect(drawActionCards(2,'coder',7).find(x=>x.kind==='catalyst')?.assetId).not.toBe(drawActionCards(2,'coder',8).find(x=>x.kind==='catalyst')?.assetId)
    expect(drawActionCards(2,'heir',7).find(x=>x.kind==='catalyst')?.assetId).not.toBe(drawActionCards(2,'broker',7).find(x=>x.kind==='catalyst')?.assetId)
  })
  it('现金卡按 amount 准确入账并结束当前牌局',()=>{
    const card:PokerActionCard={id:'cash-test',title:'测试奖金',tag:'稀有',desc:'入账 12345 元',kind:'cash',amount:12345}
    const base=createV3Game(1,{playerName:'x',age:24,origin:'coder',avatar:'x'}), game={...base,actionCards:[card],hand:[c(2),c(4),c(8)]}
    const done=act(game,{type:'TAKE_ACTION',index:0})
    expect(done.cash).toBe(base.cash+12345);expect(done.actionCards).toEqual([]);expect(done.hand).toEqual([])
  })
  it('催化卡使用自身 assetId、数值与情报徽章',()=>{
    const card:PokerActionCard={id:'catalyst-test',title:'铜价研报',tag:'独家',desc:'铜价催化 +9%',kind:'catalyst',assetId:'copper',amount:.09}
    const base=createV3Game(2,{playerName:'x',age:24,origin:'host',avatar:'x'}), done=act({...base,actionCards:[card]},{type:'TAKE_ACTION',index:0})
    expect(done.catalysts.at(-1)).toEqual({assetId:'copper',pct:.09});expect(done.intel[0]).toMatchObject({assetId:'copper',badge:'独家 · 看多'})
  })
  it('宏观卡揭示下一周期而不伪造固定标的情报',()=>{
    const card:PokerActionCard={id:'macro-test',title:'周期',tag:'宏观',desc:'揭示周期',kind:'macro'}
    const base=createV3Game(3,{playerName:'x',age:24,origin:'heir',avatar:'x'}), done=act({...base,actionCards:[card]},{type:'TAKE_ACTION',index:0})
    const next=base.macroScript!.find(x=>x.startMonth>timelineDate(base.week).monthIndex)
    expect(done.intel[0].text).toContain(next!.name);expect(done.intel[0].assetId).toBeUndefined()
  })
  it('交易和融资行动卡按字段启用折扣',()=>{
    const base=createV3Game(4,{playerName:'x',age:24,origin:'coder',avatar:'x'})
    const td:PokerActionCard={id:'td',title:'交易折扣',tag:'券',desc:'半佣',kind:'tradingDiscount',amount:.5}
    const fd:PokerActionCard={id:'fd',title:'融资折扣',tag:'券',desc:'降息',kind:'financingDiscount',amount:.005}
    expect(act({...base,actionCards:[td]},{type:'TAKE_ACTION',index:0}).tradingDiscount).toBe(.5)
    expect(act({...base,actionCards:[fd]},{type:'TAKE_ACTION',index:0}).interestDiscount).toBe(.005)
  })
})

describe('房产价格、贷款与角色减租',()=>{
  it('按揭月结减少本金且贷款归零后不再扣月供',()=>{
    const base=createV3Game(11,{playerName:'x',age:24,origin:'coder',avatar:'x'})
    let game:Game={...base,cash:100000,properties:[{id:'SHP01',loan:1000,basis:1200000,value:1200000}]}
    for(let i=0;i<4;i++)game=settle(game)
    expect(game.properties![0].loan).toBe(0)
    const cash=game.cash
    for(let i=0;i<4;i++)game=settle(game)
    expect(game.cash-cash).toBeGreaterThan(0)
    expect(game.cash-cash).toBeGreaterThan(12000)
  })
  it('月结按宏观周期更新三档市价与持仓估值',()=>{
    const base=createV3Game(12,{playerName:'x',age:24,origin:'heir',avatar:'x'})
    const before=base.propertyPrices!
    let game=base
    for(let i=0;i<4;i++)game=settle(game)
    expect(game.propertyPrices).not.toEqual(before)
    expect(Object.keys(game.propertyPrices!)).toHaveLength(3)
    expect(game.properties![0].value).toBe(game.propertyPrices!.SHP02)
  })
  it('码农、券商與男模持房均减免 4500 元基础支出',()=>{
    for(const origin of ['coder','broker','host'] as const){
      let game:Game=createV3Game(13,{playerName:'x',age:24,origin,avatar:'x'})
      game={...game,properties:[{id:'SHP01',loan:0,basis:1200000,value:1200000}]}
      for(let i=0;i<4;i++)game=settle(game)
      const expected=origin==='coder'?4500:origin==='broker'?3500:5000
      expect(game.monthlyReports![0].expenses).toBe(expected)
    }
  })
})

describe('v3 存档迁移',()=>{
  it('使用新 key 并清理 v1/v2 存档',()=>{
    const map=new Map<string,string>([['shanghaitan-2008-v2','old'],['shanghaitan-1992-v1','old']])
    const storage:StoragePort={getItem:k=>map.get(k)??null,setItem:(k,v)=>{map.set(k,v)},removeItem:k=>{map.delete(k)}}
    const archive=emptyArchive();saveArchive(storage,archive)
    expect(SAVE_KEY).toBe('shanghaitan-pixel-v3');expect(loadArchive(storage)).toEqual(archive)
    expect(map.has('shanghaitan-2008-v2')).toBe(false);expect(map.has('shanghaitan-1992-v1')).toBe(false)
  })
})
