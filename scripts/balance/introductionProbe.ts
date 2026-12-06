import { npcById, roster, type Npc } from '../../src/content/roster'
import { venueById, statKeys } from '../../src/content/places'
import { introductionTargets, scheduleOf } from '../../src/sim/introductions'
import { requiredCircle } from '../../src/sim/outingClock'
import { assetById, type Game } from '../../src/sim/model'
import { eligible, contactThreshold } from '../../src/sim/stats'
import { netWorth } from '../../src/sim/trading'
import { socialRules } from '../../src/content/social'

function unmet(g: Game, n: Npc) {
  return n.unlockReq.map(req=>{
    const missing: string[] = []
    const compare = (label:string, current:number, raw?:number) => {
      if (raw && current < contactThreshold(g,n,raw)) missing.push(label)
    }
    const names = {ability:'能力', background:'背景', wealth:'财力', charm:'魅力', vitality:'体力'}
    for (const k of statKeys) compare(names[k],g.stats[k],req.stats?.[k])
    compare('外股盈利',g.milestones.foreignProfit,req.foreignProfit)
    compare('科技股盈利',g.milestones.techProfit,req.techProfit)
    compare('大宗成交',g.milestones.commodityTrades,req.commodityTrades)
    compare('固收峰值',g.milestones.fiPeak,req.fixedIncomePeak)
    compare('净资产',netWorth(g),req.netWorth)
    if (req.holdings) {
      const held = Object.keys(g.positions).filter(id=>assetById[id].sector === '绝版卡牌' ||
        (req.holdings==='collectibles' && assetById[id].sector === '高端画作'))
      if (held.length < (req.count ?? 1)) missing.push(req.holdings==='cards'?'持卡':'藏品')
    }
    return missing.join('、')
  }).join(' 或 ')
}

// 只诊断晋升后 96 周的真实策略，不消耗游戏随机数。每人保留走得最远的一步。
export class IntroductionProbe {
  private rows = new Map<string,{stage:number; reason:string; booked:number; paid:number}>()
  private purples = roster.filter(n=>n.tier==='purple')
  private hosts = new Map(this.purples.map(n=>[n.id,roster.filter(h=>introductionTargets(h.id).some(t=>t.id===n.id)).map(h=>h.id)]))
  private record(id:string,stage:number,reason:string) {
    const row = this.rows.get(id) ?? {stage:0,reason:'',booked:0,paid:0}
    if (stage >= row.stage) Object.assign(row,{stage,reason})
    this.rows.set(id,row)
    return row
  }
  inspect(g:Game, savings:number, price:(id:string)=>number) {
    for (const n of this.purples) {
      const hosts = this.hosts.get(n.id)!.filter(id=>g.contacts[id]>=3)
      if (g.contacts[n.id]) this.record(n.id,9,'已结识')
      else if (!hosts.length) this.record(n.id,1,'同圈朋友不足Lv.3')
      else if (!eligible(g,n)) this.record(n.id,2,unmet(g,n))
      else if (!scheduleOf(g,n.id).some(s=>requiredCircle(g,venueById[s.venueId])<=g.circle)) this.record(n.id,3,'出没场所圈层')
      else if (hosts.every(h=>g.favor[h]<socialRules.introductionCost)) this.record(n.id,4,'同圈朋友人情不足2')
      else if (savings < price(n.id)) this.record(n.id,5,'积蓄不足饭钱')
      else this.record(n.id,6,'具备条件，排队托人')
    }
  }
  booked(id:string) {
    if (npcById[id].tier==='purple') this.record(id,7,'已约').booked++
  }
  paid(id:string,known:boolean) {
    if (npcById[id].tier==='purple') this.record(id,known?9:8,known?'已结识':'话题检定未过').paid++
  }
  summary() {
    return Object.fromEntries([...this.rows].map(([id,r])=>[id,r.reason+(r.booked?' '+r.paid+'/'+r.booked:'')]))
  }
}

