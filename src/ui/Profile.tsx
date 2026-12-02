import { useState } from 'react'
import { cards, tiers } from '../content/cards'
import { equipment, places } from '../content/places'
import { origins } from '../content/origins'
import { roster, type NpcTier, type UnlockReq } from '../content/roster'
import { type Game } from '../sim/model'
import { Dialog } from './Dialog'
import { CardFace, Radar, rankNames, statsText, statNames } from './Visuals'
import { avatarPath, yuan } from './format'
import { Pager } from './Pager'

function requirement(req:UnlockReq) {
  return [statsText(req.stats??{}).replaceAll('+','≥'),req.netWorth&&'净资产 '+yuan(req.netWorth),
    req.holdings&&(req.holdings==='cards'?'持有卡牌':'持有藏品')+' '+req.count+' 件',req.fixedIncomePeak&&'固收持仓峰值 '+yuan(req.fixedIncomePeak),
    req.commodityTrades&&'大宗成交 '+req.commodityTrades+' 笔',req.foreignProfit&&'外股盈利 '+yuan(req.foreignProfit),req.techProfit&&'科技股盈利 '+yuan(req.techProfit)
  ].filter(Boolean).join(' · ') || '自由偶遇'
}
const pageSize = 6
function Affinity({ level }: { level: number }) {
  return <span className="affinity" aria-label={'亲密度 '+level+'/5'}>{'◆'.repeat(level)}{'◇'.repeat(5-level)}</span>
}
export function Roster({g}:{g:Game}) {
  const [tier,filter]=useState<NpcTier|''>(''),[page,setPage]=useState(0),[index,select]=useState(0)
  const list=roster.filter(n=>!tier||n.tier===tier)
  const shown=list.slice(page*pageSize,(page+1)*pageSize), current=shown[index]
  function go(next:number){setPage(next);select(0)}
  return <><nav className="filters" aria-label="人物品阶">{(['',...Object.keys(rankNames)] as (NpcTier|'')[]).map(k=><button key={k} aria-pressed={k===tier}
    onClick={()=>{filter(k);go(0)}}>{k?rankNames[k]:'全部'}</button>)}</nav>
    <div className="catalog-layout"><div className="roster-grid">{shown.map((n,i)=>{
      const level=g.contacts[n.id]??0
      return <button key={n.id} className={'card-tile rank-'+n.tier} aria-pressed={index===i} onClick={()=>select(i)}>
        {n.companyAssetId&&<span className="company-mark" title="公司联络人">司</span>}
        <img className={level?'':'silhouette'} src={n.portrait} alt=""/>
        <b>{level?n.name:'未结识'}</b><small>{n.role}</small><Affinity level={level}/></button>
    })}</div><aside className={'catalog-detail rank-'+current.tier}><small>{rankNames[current.tier]} · {current.role}</small>
      <h3>{g.contacts[current.id]?current.name:'偶遇线索'}</h3>{g.contacts[current.id]?<p>{current.passiveDesc}</p>:<>
      <p>{places.find(p=>p.id===current.encounterPlace)!.name}</p>
      {current.unlockReq.map((req,i)=><p key={i}>{i>0?'或 ':''}{requirement(req)}</p>)}</>}</aside></div>
    <Pager page={page} size={pageSize} count={list.length} go={go}/></>
}
export function Collection({g}:{g:Game}) {
  const [tier,filter]=useState(0),[page,setPage]=useState(0),[index,select]=useState(0)
  const list=cards.filter(c=>!tier||c.tier===tier)
  const shown=list.slice(page*pageSize,(page+1)*pageSize),current=shown[index]
  function go(next:number){setPage(next);select(0)}
  return <><div className="catalog-head"><label>已收集 <b>{g.collection.length} / {cards.length}</b>
    <progress value={g.collection.length} max={cards.length}/></label><nav className="filters" aria-label="牌型">
    {['全部',...tiers].map((t,i)=><button key={t} aria-pressed={tier===i} onClick={()=>{filter(i);go(0)}}>{t}</button>)}</nav></div>
    <div className="catalog-layout"><div className="collection">{shown.map((c,i)=><button key={c.id} className={'collection-card tier-'+c.tier}
      aria-pressed={index===i} onClick={()=>select(i)}><CardFace id={c.id}/></button>)}</div>
      <aside className="catalog-detail"><small>{g.collection.includes(current.id)?'✓ 已收集':'未收集'} · {tiers[current.tier-1]}</small>
      <h3>{current.name}</h3><p>{current.desc}</p></aside></div>
    <Pager page={page} size={pageSize} count={list.length} go={go}/></>
}
const benefits={background:'融资和房贷利率',ability:'调研准确度与交易费用',wealth:'私行与家族人物门槛',charm:'换牌费、折扣与亲密度',vitality:'每月精力上限'}
export function Profile({g,close,home,crt,toggleCrt}:{g:Game;close:()=>void;home:()=>void;crt:boolean;toggleCrt:()=>void}) {
  const [tab,select]=useState(0)
  return <Dialog title="人物与五维档案" close={close}><nav className="subtabs">{['主角五维与装备','36 人物图鉴','54 行动卡图鉴'].map((t,i)=><button key={t}
    aria-pressed={tab===i} onClick={()=>select(i)}>{t}</button>)}</nav>
    {tab===0?<div className="profile-layout"><section className="identity-card"><img src={avatarPath(g.person.avatar)} alt="主角"/><h3>{g.person.name}</h3>
      <small>{g.person.age} 岁 · {origins[g.person.origin].name}</small><button onClick={home}>返回开屏</button><button aria-pressed={crt} onClick={toggleCrt}>CRT 扫描线</button></section>
      <Radar stats={g.stats}/><section className="benefits">{(Object.keys(benefits) as (keyof typeof benefits)[]).map(k=><p key={k}><b>{statNames[k]}</b> {benefits[k]}</p>)}
        <h3>装备 · {g.equipment.length} / 12</h3><div className="equipment-grid">{equipment.filter(e=>g.equipment.includes(e.id)).map(e=><span className="tag" key={e.id} title={statsText(e.bonus)}>{e.name}</span>)}
        {!g.equipment.length&&<small>尚未购置</small>}</div></section></div>:tab===1?<Roster g={g}/>:<Collection g={g}/>}</Dialog>
}
