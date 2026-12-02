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
function Roster({g}:{g:Game}) {
  const [tier,filter]=useState<NpcTier|''>(''),[page,setPage]=useState(0)
  const list=roster.filter(n=>!tier||n.tier===tier)
  return <><nav className="filters">{(['',...Object.keys(rankNames)] as (NpcTier|'')[]).map(k=><button key={k} aria-pressed={k===tier}
    onClick={()=>{filter(k);setPage(0)}}>{k?rankNames[k]:'全部'}</button>)}</nav>
    <div className="roster-grid">{list.slice(page*4,page*4+4).map(n=><article key={n.id} className={'rank-'+n.tier}>
      <img className={g.contacts[n.id]?'':'silhouette'} src={n.portrait} alt=""/><div><small>{rankNames[n.tier]} · {n.role}</small>
        <h3>{g.contacts[n.id]?n.name:'未结识'} {g.contacts[n.id]&&<small>Lv.{g.contacts[n.id]}</small>}</h3>
        {g.contacts[n.id]?<p>生效中 · {n.passiveDesc}</p>:<p>{places.find(p=>p.id===n.encounterPlace)!.name}<br/>{n.unlockReq.map(requirement).join(' 或 ')}</p>}</div></article>)}</div>
    <Pager page={page} size={4} count={list.length} go={setPage}/></>
}
function Collection({g}:{g:Game}) {
  const [tier,filter]=useState(1),[page,setPage]=useState(0)
  const list=cards.filter(c=>c.tier===tier)
  return <><div className="catalog-head"><b>已收集 {g.collection.length} / 54</b><nav className="filters">{tiers.map((t,i)=>
    <button key={t} aria-pressed={tier===i+1} onClick={()=>{filter(i+1);setPage(0)}}>{t}</button>)}</nav></div>
    <div className="collection">{list.slice(page*4,page*4+4).map(c=><article key={c.id} className={g.collection.includes(c.id)?'owned':''}>
      <CardFace id={c.id}/><div><h3>{c.name}</h3><p>{c.desc}</p><small>{g.collection.includes(c.id)?'✓ 已收集':'未收集'}</small></div></article>)}</div>
    <Pager page={page} size={4} count={list.length} go={setPage}/></>
}
const benefits={background:'融资和房贷利率',ability:'调研准确度与交易费用',wealth:'私行与家族人物门槛',charm:'换牌费、折扣与亲密度',vitality:'每月精力上限'}
export function Profile({g,close,home,crt,toggleCrt}:{g:Game;close:()=>void;home:()=>void;crt:boolean;toggleCrt:()=>void}) {
  const [tab,select]=useState(0)
  return <Dialog title="人物与五维档案" close={close}><nav className="subtabs">{['主角五维与装备','36 人物图鉴','54 行动卡图鉴'].map((t,i)=><button key={t}
    aria-pressed={tab===i} onClick={()=>select(i)}>{t}</button>)}</nav>
    {tab===0?<div className="profile-layout"><section className="identity-card"><img src={avatarPath(g.person.avatar)} alt="主角"/><h3>{g.person.name}</h3>
      <small>{g.person.age} 岁 · {origins[g.person.origin].name}</small><button onClick={home}>返回开屏</button><button aria-pressed={crt} onClick={toggleCrt}>CRT 扫描线</button></section>
      <Radar stats={g.stats}/><section className="benefits">{(Object.keys(benefits) as (keyof typeof benefits)[]).map(k=><p key={k}><b>{statNames[k]}</b> {benefits[k]}</p>)}
        <h3>装备 · {g.equipment.length} / 12</h3><div>{equipment.filter(e=>g.equipment.includes(e.id)).map(e=><span className="tag" key={e.id} title={statsText(e.bonus)}>{e.name}</span>)}
        {!g.equipment.length&&<small>尚未购置</small>}</div></section></div>:tab===1?<Roster g={g}/>:<Collection g={g}/>}</Dialog>
}
