import { assets } from '../content/assets'
import { applies } from '../sim/worldEvents'
import { useState } from 'react'
import { npcById } from '../content/roster'
import { assetById, type Game, type MailItem } from '../sim/model'
import { stamp } from '../sim/macro'
import type { Send } from './Workspace'
import { Pager } from './Pager'
import { Statement } from './Statement'
import { Dialog } from './Dialog'

const folders = { market:'市场与事件',npc:'人物往来',bill:'月度账单' }
function MailTargets({mail,locate}:{mail:MailItem;locate:(id:string)=>void}) {
  const related=mail.event ? assets.filter(a=>applies(mail.event!,a)) : mail.assetId ? [assetById[mail.assetId]] : []
  const [id,setId]=useState(mail.assetId??related[0]?.id)
  if(!related.length)return null
  return <div className="mail-targets">{related.length>1&&<select aria-label="关联标的" value={id} onChange={e=>setId(e.target.value)}>
    {related.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select>}
    <button onClick={()=>locate(id)}>去交易{related.length===1?' · '+related[0].name:''}</button></div>
}
export function Mailbox({g,send,close,locate}:{g:Game;send:Send;close:()=>void;locate:(id:string)=>void}) {
  const [folder,setFolder]=useState<MailItem['category']>('market'),[page,setPage]=useState(0)
  const [id,select]=useState(''), mail=g.inbox.find(m=>m.id===id)
  const list=g.inbox.filter(m=>m.category===folder).reverse(), size=5
  return <Dialog title="邮箱" close={close}><div className="mail-columns">
    <nav className="folders">{(Object.keys(folders) as (keyof typeof folders)[]).map(k=><button key={k} aria-pressed={folder===k}
      onClick={()=>{setFolder(k);setPage(0);select('')}}>{folders[k]}<small>{g.inbox.filter(m=>m.category===k&&!m.read).length}</small></button>)}</nav>
    <section className="mail-list">{list.slice(page*size,(page+1)*size).map(m=><button key={m.id} className={!m.read?'new':''} aria-pressed={id===m.id}
      onClick={()=>{select(m.id);if(!m.read)send({type:'READ_MAIL',mailId:m.id})}}>
      {m.npcId&&<img src={npcById[m.npcId].portrait} alt=""/>}<span>{m.title}</span></button>)}
      {!list.length&&<small>暂无邮件</small>}<Pager count={list.length} size={size} page={page} go={setPage}/></section>
    <article className="mail-reader">{mail ? <><small>{stamp(mail.week)}　{mail.npcId ? npcById[mail.npcId].name : folders[folder]}</small><h3>{mail.title}</h3>
      {mail.statement ? <Statement bill={mail.statement}/> : <p>{mail.body}</p>}
      <MailTargets key={mail.id} mail={mail} locate={locate}/>
      {mail.choices?.map(c=><button key={c.id} disabled={!!mail.reply} onClick={()=>send({type:'REPLY_MAIL',mailId:mail.id,choiceId:c.id})}>{mail.reply===c.id?'✓ ':''}{c.label}</button>)}</> : <small>选择邮件</small>}</article>
  </div></Dialog>
}
