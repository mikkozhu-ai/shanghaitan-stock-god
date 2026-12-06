import { useState } from 'react'
import { cityEventById } from '../content/cityEvents'
import { venueById } from '../content/places'
import { npcById, roster } from '../content/roster'
import { approachChance, approachReason, dinnerRates, dinnerTopics, whoIsAt } from '../sim/introductions'
import { readings } from '../content/fieldNotes'
import { outingRules } from '../content/outing'
import { assetById, type StrollOutcome, type Game } from '../sim/model'
import { atStop } from '../sim/outingClock'
import { mealPrice } from '../sim/relationships'
import { Dialog } from './Dialog'
import { rankNames } from './Visuals'
import type { Send } from './Workspace'

const signed = (n: number) => (n > 0 ? '+' : '') + n.toLocaleString('zh-CN')
const stranger = (tier: keyof typeof rankNames) => '一位陌生人 · ' + rankNames[tier] + '卡'

function publicText(g: Game, text: string) {
  return roster.reduce((line,n)=> g.contacts[n.id] ? line : line.replaceAll(n.name,stranger(n.tier)),text)
}

function Receipt({receipt,g}: {receipt: StrollOutcome; g: Game}) {
  const r = receipt.lines
  if (!r) return <p>{publicText(g,receipt.summary)}</p>
  const field = r.field
  return <section className="outing-receipt">
    <h3>{r.title}</h3>
    <p>精力 {signed(r.energy)}　现金 {signed(r.cash)} 元</p>
    {r.experience && <p>{r.experience}</p>}
    {r.people && <p>{r.people}</p>}
    {field && <>
      <strong>{assetById[field.assetId].name}</strong>
      <p>“{field.scene}”</p>
      <p className="reading-line"><span className="reading-scale" aria-hidden="true">
        {readings.map((name,i)=><i key={name} data-filled={i<=field.reading}/>)}</span>
        {readings[field.reading]}　 第 {field.untilWeek} 周末前有效，已记入情报网</p>
    </>}
    {r.notes?.map((note,i)=><p key={i}>{publicText(g,note)}</p>)}
  </section>
}
export function OutingSummary({g,send,place,receipt,close}: {g:Game; send:Send; place:string; receipt?:StrollOutcome; close:()=>void}) {
  const [earlier,setEarlier] = useState<StrollOutcome[]>([])
  const followUp: Send = cmd => {
    if (receipt) setEarlier(lines=>[...lines,receipt])
    send(cmd)
  }
  const city = g.pendingCityEvent && cityEventById[g.pendingCityEvent.eventId]
  const here = place ? whoIsAt(g,place) : []
  const dinners = g.outing.dinners.filter(d=>d.week===g.week && atStop(g,d) && d.venueId===place)
  return <Dialog title="外出小结" close={city ? undefined : close}>
      <div className="outing-summary">{earlier.map(r=><Receipt g={g} key={r.id} receipt={r}/>)}
        {receipt ? <Receipt g={g} receipt={receipt}/> : <h3>{venueById[place]?.name}</h3>}
        {city ? <section><b>{publicText(g,city.title)}</b><p>{publicText(g,city.desc)}</p>{city.choices.map(c=>
          <button key={c.id} className="city-choice-btn px-raised" disabled={(c.energyCost??0)>g.energy || (!!c.cashCost && c.cashCost>g.cash)}
            onClick={()=>send({type:'RESOLVE_CITY_EVENT',choiceId:c.id})}>{c.label} · {c.costText}</button>)}</section> :
          <>{here.map(n=><div key={n.id}><span>{g.contacts[n.id] ? n.name + ' · ' + rankNames[n.tier] + '卡' : stranger(n.tier)} </span>
            {!g.contacts[n.id] && <button className="px-raised" disabled={!!approachReason(g,place,n.id)}
              onClick={()=>followUp({type:'APPROACH',venueId:place,npcId:n.id})}>{approachReason(g,place,n.id)||`搭话 · 1⚡ · 约 ${Math.round(approachChance(g,n)*20)*5}%`}</button>}</div>)}
          {dinners.map(d=><section key={d.target}><b>{stranger(npcById[d.target].tier)} · 饭钱 ¥{mealPrice(g,d.target)*outingRules.dinnerFactor} · 1⚡</b>
            {dinnerRates(g,d.host,d.target).map((rate,i)=><button className="px-raised" key={i} disabled={!!g.outing.attended[g.tick] || g.energy<1 || g.cash<mealPrice(g,d.target)*outingRules.dinnerFactor}
              onClick={()=>followUp({type:'ATTEND_DINNER',venueId:place,npcId:d.target,topic:i})}>{dinnerTopics[i]} · {rate<.45?'低':rate<.65?'中':'高'}</button>)}</section>)}</>}
      </div>
    </Dialog>
}
