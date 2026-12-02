import { useState } from 'react'
import type { Asset } from '../content/assets'
import { assetById, type Game } from '../sim/model'
import { profit } from '../sim/trading'
import { Dialog } from './Dialog'
import { Pager } from './Pager'
import { yuan } from './format'
import type { Send } from './Workspace'

export function Holdings({g,send,close,locate}:{g:Game;send:Send;close:()=>void;locate:(a:Asset)=>void}) {
  const [index,setPage]=useState(0)
  const ids=[...Object.keys(g.positions),...Object.keys(g.homes)]
  const page=Math.min(index,Math.max(0,Math.ceil(ids.length/4)-1))
  return <Dialog title="持仓总览" close={close}><div className="holdings-list">
    {ids.slice(page*4,page*4+4).map(id=>{
      const p=g.positions[id],h=g.homes[id]
      return <article key={id}><button onClick={()=>locate(assetById[id])}>{assetById[id].name} ↗</button><span>{p?
        (p.side==='short'?'空':'多')+' '+p.qty+' · 浮盈亏 '+yuan(profit(p,g.quotes[id].price)):'贷款余额 '+yuan(h.loan)}</span>
        <button onClick={()=>send({type:h?'sellHome':'close',id})}>{h?'卖出结清':'一键平仓'}</button></article>
    })}{!ids.length&&<p>当前空仓</p>}</div><Pager page={page} count={ids.length} size={4} go={setPage}/></Dialog>
}
