import { assetById, itemById, type Game } from '../sim/model'
import { tiers, type ItemId } from '../content/cards'
import { CardFace } from './Visuals'
import { Dialog } from './Dialog'
import type { Send } from './Workspace'

function CardDetails({id}:{id:ItemId}) {
  const c=itemById[id]
  return <article className="card-detail"><CardFace id={id}/><div><small>{tiers[c.tier-1]}</small><h3>{c.name}</h3><p>{c.desc}</p></div></article>
}
export function CardDialog({g,slot,target,send,close}:{g:Game;slot:number;target:string;send:Send;close:()=>void}) {
  const id=g.inventory[slot], c=itemById[id]
  return <Dialog title="行动卡" close={close}><CardDetails id={id}/>{(c.scope==='target'||c.scope==='tab')&&<small className="card-target">当前标的 · {assetById[target].name}</small>}<div className="decision">
    <button className="gold" onClick={()=>{send({type:'item',slot,id:target});close()}}>{c.scope==='target'||c.scope==='tab'?'对当前标的使用':'立即使用'}</button>
    <button onClick={()=>{send({type:'DISCARD_CARD',slot});close()}}>弃牌换燃料 (+1){c.tier>=3?' · +2精力':''}</button></div></Dialog>
}
export function ReplaceDialog({g,send}:{g:Game;send:Send}) {
  return <Dialog title="3 换 1 · 替换行动卡"><CardDetails id={g.pendingCard!}/><p>选一张替换。弃卡 +1 换牌燃料，顺子及以上 +2 精力。</p>
    <div className="replacement">{g.inventory.map((id,slot)=><button key={slot} onClick={()=>send({type:'REPLACE_CARD',slot})}><CardFace id={id}/><span>{itemById[id].desc}</span></button>)}</div>
    <button onClick={()=>send({type:'REPLACE_CARD',slot:null})}>回收新卡</button></Dialog>
}
