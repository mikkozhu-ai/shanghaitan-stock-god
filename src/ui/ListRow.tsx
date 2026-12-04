import { useState, type ReactNode } from 'react'
import { FloatText } from './FloatText'

export function ListRow({title,subtitle,icon,info,selected,unread,disabled,feedback,onClick}:{
  title:string;subtitle?:string;icon?:ReactNode;info?:ReactNode;selected?:boolean;unread?:boolean
  disabled?:boolean;feedback?:string;onClick:()=>void
}) {
  const [click,count] = useState(0)
  return <button className="list-row px-raised" aria-pressed={selected} disabled={disabled} onClick={()=>{count(n=>n+1);onClick()}}>
    {icon && <span className="row-icon">{icon}</span>}<span className="row-copy"><strong data-unread={!!unread}>{title}</strong>
    {subtitle && <small>{subtitle}</small>}</span>{info && <span className="row-info">{info}</span>}
    {!!click && <FloatText key={click}>{feedback??title}</FloatText>}</button>
}
