import type { KeyboardEvent } from 'react'

export function tabArrows(e: KeyboardEvent<HTMLElement>) {
  if (!['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) return
  const tabs = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]'))
  const index = tabs.indexOf(document.activeElement as HTMLButtonElement)
  if (index < 0) return
  e.preventDefault()
  const next = e.key==='Home' ? 0 : e.key==='End' ? tabs.length-1 : (index+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length
  tabs[next].focus()
  tabs[next].click()
}
export function Tabs<T extends string>({label,items,value,change}:{label:string;items:readonly {id:T;label:string;count?:number}[];value:T;change:(id:T)=>void}) {
  return <nav className="panel-tabs" role="tablist" aria-label={label} onKeyDown={tabArrows}>{items.map(item=>
    <button key={item.id} type="button" role="tab" className="px-raised" aria-selected={item.id===value} tabIndex={item.id===value?0:-1}
      onClick={()=>change(item.id)}>{item.label}{!!item.count && <sup>{item.count}</sup>}</button>)}</nav>
}
