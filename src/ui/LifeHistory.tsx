import { useState } from 'react'
import { circles } from '../content/growth'
import { lifeLines } from '../content/lifeLines'
import { dateAt } from '../sim/calendar'
import type { Game } from '../sim/model'
import { netWorth } from '../sim/trading'
import { yuan } from './format'
import './lifeHistory.css'

export function LifeHistory({g,ending}: {g:Game; ending?:boolean}) {
  const [selected,select]=useState('')
  const points=[...g.worthHistory,{week:g.week,worth:netWorth(g)}]
  const transform=(n:number)=>Math.sign(n)*Math.log10(1+Math.abs(n)/1000)
  const low=Math.min(0,...points.map(p=>transform(p.worth)))
  const high=Math.max(transform(circles[4].worth),...points.map(p=>transform(p.worth)))
  const span=Math.max(17*48,g.week)
  const x=(week:number)=>70+720*week/span
  const y=(worth:number)=>130-116*(transform(worth)-low)/(high-low)
  const notes=points.flatMap(p=>p.event || p.milestone ? [{week:p.week,worth:p.worth,text:p.event || '净资产达到'+yuan(p.milestone!)}] : [])
  let epitaph=''
  for (const c of g.lifeChoices) {
    const e=lifeLines[g.person.origin].find(e=>e.id===c.event)!
    const o=e.choices[c.option]
    epitaph=o.epitaph || epitaph
    const action = e.id === 'graduate' && o.label === '不折腾' ? '进大厂' : o.label
    const point=[...points].reverse().find(p=>p.week<=c.week)
    notes.push({week:c.week,worth:c.worth ?? point?.worth ?? g.startingWorth,text:e.title+' · '+action+'。'+(c.historical ? '旧档追记。' : o.result)})
  }
  notes.sort((a,b)=>b.week-a.week)
  return <section className="life-history" aria-label="生涯">
    <svg viewBox="0 0 800 153" aria-label="净资产曲线，纵轴为对数刻度">
      {circles.slice(1).map(c=><g key={c.title}><line x1="70" x2="790" y1={y(c.worth)} y2={y(c.worth)} stroke="#47554f"/>
        <text x="2" y={y(c.worth)+4}>{c.worth/10000}万</text></g>)}
      <polyline points={points.map(p=>x(p.week)+','+y(p.worth)).join(' ')} fill="none" stroke="#d2b874" strokeWidth="2"/>
      {Array.from({length:18},(_,i)=><text key={i} x={x(i*48)} y="149" textAnchor="middle">{i}年</text>)}
      {notes.map((n,i)=><g key={i} role="button" tabIndex={0} aria-label={n.text} onClick={()=>select(n.text)}
        onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(n.text)}}}>
        <circle cx={x(n.week)} cy={y(n.worth)} r="7" fill="transparent"/><circle cx={x(n.week)} cy={y(n.worth)} r="3" fill="#edce83"/></g>)}
    </svg>
    {selected && <strong aria-live="polite">{selected}</strong>}
    <div className="life-log">{notes.length ? notes.map((n,i)=>{const d=dateAt(n.week);return <p key={i}><time>{d.year}.{String(d.month).padStart(2,'0')}</time>　{n.text}</p>}) : <p>尚无生涯大事。</p>}</div>
    {ending && <p>{epitaph || '账簿合上时，窗外的浦江还在走船'}。</p>}
  </section>
}
