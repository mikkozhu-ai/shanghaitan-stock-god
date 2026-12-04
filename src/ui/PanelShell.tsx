import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react'
import type { Game } from '../sim/model'
import { PixelIcon } from './Visuals'

export type DockPanel = 'action'|'stroll'|'mail'|'profile'
export const PanelFeedback = createContext<{toast:string;result:string;dismiss:()=>void}>({toast:'',result:'',dismiss:()=>{}})
export function PanelShell({kind,title,banner,tabs,close,children,meta}:{
  g?:Game;kind:DockPanel;title:string;banner:string;tabs?:ReactNode;close:()=>void;children:ReactNode;meta?:ReactNode
}) {
  const ref = useRef<HTMLElement>(null)
  const {toast,result,dismiss} = useContext(PanelFeedback)
  useEffect(()=>{
    const opener=document.activeElement as HTMLElement|null
    const el=ref.current!
    el.focus()
    return ()=>{if(opener?.isConnected)opener.focus()}
  },[])
  return <div className={'panel-shade '+kind}><section ref={ref} className="panel-shell px-frame" role="dialog" aria-modal={false} aria-label={title}
    tabIndex={-1} onKeyDown={e=>{
      if(e.key==='Escape'){e.stopPropagation();close();return}
      if(e.key!=='Tab')return
      const nodes=Array.from(e.currentTarget.querySelectorAll<HTMLElement>('button:enabled, select, summary, [href]')).filter(n=>n.tabIndex>=0 && n.getClientRects().length)
      const first=nodes[0],last=nodes.at(-1)
      if(e.shiftKey && (document.activeElement===first||document.activeElement===ref.current)){e.preventDefault();last?.focus()}
      else if(!e.shiftKey && document.activeElement===last){e.preventDefault();first?.focus()}
    }}>
    <header className="panel-head"><img className="panel-banner" src={banner} alt=""/><h2><PixelIcon name={kind}/>{title}</h2>{tabs}
      <button className="px-raised panel-close" onClick={close} aria-label="关闭"><PixelIcon name="close"/></button></header>
    {meta}
    <div className={'panel-body '+kind+'-body'}>{children}
      {result && <button className="result-card px-raised" role="status" onClick={dismiss}>{result}</button>}</div>
    {toast && <aside className="panel-toast" role="status">{toast}</aside>}
  </section></div>
}
