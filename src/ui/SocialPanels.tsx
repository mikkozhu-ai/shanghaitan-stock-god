import { useState } from 'react'
import { assets } from '../content/assets'
import { equipment, places, services, type PlaceId } from '../content/places'
import { npcById, type Npc } from '../content/roster'
import { assetById, type Game } from '../sim/model'
import { maxEnergy } from '../sim/stats'
import { topics } from '../sim/social'
import { Dialog } from './Dialog'
import { Pager } from './Pager'
import { statNames, statsText, rankNames } from './Visuals'
import { yuan } from './format'
import type { Send } from './Workspace'

type Props = {g:Game;send:Send;close:()=>void}
export function RevealNpc({n,close}:{n:Npc;close:()=>void}) {
  return <Dialog title="新人物 · 初次结识" close={close}><div className={'npc-reveal rank-'+n.tier}><img src={n.portrait} alt={n.name}/>
    <div><small>{rankNames[n.tier]} · {n.role}</small><h2>{n.name}</h2><p>{n.passiveDesc}</p>
    {n.companyAssetId&&<span className="tag">联络公司 · {assetById[n.companyAssetId].name}</span>}<button className="gold" onClick={close}>收下名片</button></div></div></Dialog>
}
export function Stroll({g,send,close}:Props) {
  const [place,select]=useState<PlaceId>('mall'),[page,setPage]=useState(0)
  const site=places.find(p=>p.id===place)!
  const rows=services.filter(s=>s.placeId===place).map(s=>({id:s.id,name:s.name,cost:s.price,energy:s.energy,owned:false,
    benefit:statsText(s.xp)+' 经验'+(s.recover?' · 回复 '+Math.min(s.recover,maxEnergy(g)-g.energy+s.energy)+' 精力':'')}))
  if(place==='mall') rows.push(...equipment.map(e=>({id:e.id,name:e.name,cost:Math.round(e.price*(1-g.stats.charm/500)),
    energy:1,owned:g.equipment.includes(e.id),benefit:statsText(e.bonus)+' · 永久'})))
  return <Dialog title="随便逛逛" close={close}><div className="stroll-layout"><nav className="places">{places.map(p=><button key={p.id}
    aria-pressed={p.id===place} onClick={()=>{select(p.id);setPage(0)}} style={{backgroundImage:'url('+p.scene+')'}}><span>{p.name}</span></button>)}</nav>
    <section className="activity-list"><h3>{site.name}</h3>{rows.slice(page*4,page*4+4).map(r=><button key={r.id} disabled={r.owned||g.cash<r.cost||g.energy<r.energy}
      onClick={()=>send({type:'STROLL_PLACE',placeId:place,activityId:r.id})}><b>{r.name}</b><span>{r.owned?'✓ 已持有':yuan(r.cost)+' · '+r.energy+' 精力'}</span><small>{r.benefit}</small></button>)}
    <Pager count={rows.length} page={page} size={4} go={setPage}/></section></div></Dialog>
}
export function Actions({g,send,close}:Props) {
  const [company,mode]=useState(false),[page,setPage]=useState(0),[key,select]=useState('')
  const [request,setRequest]=useState<{count:number;lv:number;topic:number}|null>(null)
  const rows=company ? assets.filter(a=>a.contactIds.some(id=>g.contacts[id])).map(a=>({
    key:a.id,n:npcById[a.contactIds.find(id=>g.contacts[id])!],name:a.name
  })) : Object.keys(g.contacts).map(id=>({key:id,n:npcById[id],name:npcById[id].name}))
  const selected=rows.find(r=>r.key===key), n=selected?.n
  const response=request&&g.inbox.slice(request.count).find(m=>m.clue&&m.npcId===n?.id)
  function speak(topic:number) {
    if(!n)return
    setRequest({count:g.inbox.length,lv:g.contacts[n.id],topic})
    if(company)send({type:'VISIT_COMPANY',assetId:key,topicIndex:topic})
    else send({type:'INTERACT_NPC',npcId:n.id,topicIndex:topic})
  }
  return <Dialog title="行动" close={close}><nav className="subtabs">{['约见人物','拜访公司'].map((label,i)=><button key={label} aria-pressed={company===!!i}
    onClick={()=>{mode(!!i);select('');setRequest(null);setPage(0)}}>{label}</button>)}</nav>
    <div className="meet-layout"><section className="contacts">{rows.slice(page*4,page*4+4).map(r=><button key={r.key} aria-pressed={key===r.key}
      onClick={()=>{select(r.key);setRequest(null)}}><img src={r.n.portrait} alt=""/><span>{r.name}<small>{company?r.n.name:r.n.role}</small></span></button>)}
      {!rows.length&&<p>去逛逛，结识新的联络人。</p>}<Pager page={page} size={4} count={rows.length} go={setPage}/></section>
    {n ? <article className="meeting" style={{backgroundImage:'url('+places.find(p=>p.id===n.encounterPlace)!.scene+')'}}>
      <img src={n.portrait} alt={n.name}/><div className="speech"><small>{rankNames[n.tier]} · {n.role}　亲密 Lv.{g.contacts[n.id]}</small>
      <h3>{n.name}{company?' · '+selected.name:''}</h3>
      {response?.clue&&request ? <><p>“{assetById[response.clue.assetId].name}，我看到第 {response.clue.untilWeek+1} 周。<mark>{response.clue.keyword}</mark>。”</p>
        <small role="status">{n.focusStats.map(k=>statNames[k]+'经验 +'+(10+request.topic*2)).join(' · ')}　亲密 +{g.contacts[n.id]-request.lv}</small></> :
        <p>“想听听{n.mailTopic}？坐下聊。”<small>{n.focusStats.map(k=>statNames[k]).join(' / ')}经验 · 精力 1</small></p>}
      <div className="topic-buttons">{topics.map((t,i)=><button key={t} disabled={g.energy<1} onClick={()=>speak(i)}>{t}</button>)}</div></div></article> :
      <div className="meeting idle" style={{backgroundImage:'url('+places[3].scene+')'}}><span>{company?'选择联络公司':'选择约见人物'}</span></div>}</div></Dialog>
}
