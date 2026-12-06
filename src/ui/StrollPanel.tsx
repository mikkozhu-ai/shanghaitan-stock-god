import { useState } from 'react'
import { OutingSummary } from './OutingSummary'
import { fieldDirections } from '../content/fieldNotes'
import { circles } from '../content/growth'
import { mealPrice } from '../sim/relationships'
import { outingRules, slotNames } from '../content/outing'
import { districtById, equipment, venueById, venues, type DistrictId } from '../content/places'
import { npcById } from '../content/roster'
import { calendarFor } from '../sim/cityCalendar'
import { whoIsAt } from '../sim/introductions'
import { ktvCost, tableCost } from '../sim/minigameFlow'
import { type Game } from '../sim/model'
import { atStop, doorReason, outingDay, outingSlot, requiredCircle, stopLabel } from '../sim/outingClock'
import { gearPrice, venueAvailability } from '../sim/social'
import { venueDescription } from '../sim/venueTraining'
import { Dialog } from './Dialog'
import { PanelShell } from './PanelShell'
import { StrollMap } from './StrollMap'
import { faceBoxImgStyle } from './format'
import { rankNames } from './Visuals'
import type { Send } from './Workspace'

export function StrollPanel({g,send,close,onOpenKtv}: {g:Game;send:Send;close:()=>void;onOpenKtv?:()=>void}) {
  const [district,setDistrict] = useState<DistrictId>('lujiazui')
  const [calendar,setCalendar] = useState(false)
  const [shop,setShop] = useState('')
  const [site,setSite] = useState('')
  const [seen,setSeen] = useState(g.pendingCityEvent ? -1 : g.lastStroll?.id ?? -1)
  const slot = outingSlot(g), out = g.lastStroll
  const summary = out && out.id !== seen ? out : undefined
  const place = summary?.venueId ?? site
  const entries = calendarFor(g.seed,g.week)
  const today = entries.filter(e=>e.day===outingDay(g))
  const preview = slot ? g : {...g,phase:'breakToNight' as const}
  function leave() { setSeen(out?.id ?? -1); setSite('') }
  return <PanelShell kind="stroll" g={g} title="逛逛" banner={districtById[district].scene} close={close}>
    <StrollMap g={g} selected={district} onSelect={setDistrict}/>
    <article className="outing-list">
      <header><b>{slot ? slotNames[slot] : '盘中 · 收盘后可出门'}</b>
        <button className="px-raised calendar-button" onClick={()=>setCalendar(true)}>城市日历 · {today.length ? '今日 '+today.map(e=>e.title).join('、')+' / ' : ''}本周 {entries.map(e=>stopLabel(e)+' '+e.title).join(' / ')}</button>
      </header>
      <div className="outing-scroll">
        <h3>{districtById[district].name}</h3>
        <div className="outing-venues">{venues.filter(v=>v.districtId===district && v.id!=='halfMarathon').map(v=>{
          const status=venueAvailability(g,v), locked=requiredCircle(g,v)>g.circle
          const guests=whoIsAt(preview,v.id).filter(n=>slot || g.contacts[n.id])
          const game=v.kind==='game', ktv=v.id==='ktvClub'
          const fee=game ? ktv ? ktvCost(g,'normal') : tableCost(g) : status.price
          const reason=locked ? '需要'+circles[requiredCircle(g,v)].title : !slot ? '收盘后可去' : status.reason ||
            (game && (ktv ? g.ktvLeft : g.tableLeft)<=0 ? '本周次数已用完' : game && g.cash<fee ? '现金不足' : '')
          function depart() {
            if (ktv) onOpenKtv?.()
            else if (game) {close();send({type:'START_MINIGAME',kind:'table'})}
            else if (v.kind==='shop') setShop(v.id)
            else send({type:'STROLL_PLACE',placeId:district,activityId:v.id})
          }
          return <section key={v.id} className="outing-venue" data-locked={locked}>
            <button className="venue-card px-raised" data-venue={v.id} disabled={!!reason || (ktv && !onOpenKtv)} onClick={depart}>
              <b>{locked ? '◆ ' : ''}{v.name}</b><small>{v.hours.map(h=>slotNames[h]).join(' / ')}</small>
              <span>{venueDescription(g,v) || '会友'} · {v.energy}⚡ · ¥{fee}{ktv?'起':''}</span>
              {reason && <small>{reason}</small>}
            </button>
            {guests.length>0 && <button className="guest-list px-raised" disabled={!slot || !!doorReason(g,v)}
              onClick={()=>setSite(v.id)} aria-label={v.name+'在场人物'}>
              {guests.map(n=><span key={n.id} className={'tier-sil-'+n.tier} title={g.contacts[n.id]?n.name:rankNames[n.tier]+'卡'}>
                <img src={n.portrait} alt={g.contacts[n.id]?n.name:'未识'} className={g.contacts[n.id]?'':'sil-portrait'} style={faceBoxImgStyle(n.faceBox)}/>
              </span>)}
            </button>}
            {v.shopId && v.kind!=='shop' && <button className="px-raised" disabled={!!doorReason(g,v)} onClick={()=>setShop(v.id)}>选购行头</button>}
          </section>
        })}</div>
        <section className="field-directions"><h4>实地调研 · 1 精力</h4>
          {fieldDirections.filter(d=>d.district===district).map(d=><button className="px-raised" key={d.id}
            disabled={!slot || g.energy<1 || g.outing.weekly[d.id]===g.week} onClick={()=>send({type:'OBSERVE',id:d.id})}>
            {d.site} · {d.name} {g.outing.weekly[d.id]===g.week?'✓ 本周已看':!slot?'· 收盘后可去':''}</button>)}
        </section>
      </div>
    </article>
    {calendar && <Dialog title="城市日历" close={()=>setCalendar(false)}>
      {[0,1,2].map(offset=><section className="calendar-week" key={offset}><h3>第 {g.week+offset+1} 周</h3>
        {calendarFor(g.seed,g.week+offset).map(e=>{
          const v=venueById[e.venueId], due=offset===0 && atStop(g,e)
          const reason=!due?'未到时段':doorReason(g,v) || (g.outing.attended[g.tick]?'本时段已参加':e.kind==='marathon'?venueAvailability(g,v).reason:e.event && g.energy<1?'精力不足':'')
          return <div key={e.id}><b>{stopLabel(e)} · {e.title}</b><small>{v.name} · {e.desc} {e.kind==='social' ? '另有'+e.guests.length+'位到场，搭话可重试' : e.kind==='sale' ? '到店七折' : e.kind==='fair' ? '恢复2精力' : e.kind==='market' ? '取得行情预告' : '体力需60'}</small>
            {reason ? <span className="calendar-status">{reason}</span> : <button className="px-raised" onClick={()=>{setCalendar(false);send({type:'ATTEND_CALENDAR',id:e.id})}}>
              {e.event?'到场 · 1⚡':e.kind==='marathon'?'参赛 · '+v.energy+'⚡ · ¥'+venueAvailability(g,v).price:'到场'}</button>}</div>
        })}
        {g.outing.dinners.filter(d=>d.week===g.week+offset).map(d=><div key={d.target}><b>{stopLabel(d)} · {npcById[d.target].name}的饭局</b>
          <small>{venueById[d.venueId].name}</small>
          {offset!==0 || !atStop(g,d) ? <span className="calendar-status">未到时段</span> :
            g.outing.attended[g.tick] || !g.energy || g.cash < mealPrice(g,d.target)*outingRules.dinnerFactor ?
              <span className="calendar-status">{g.outing.attended[g.tick] ? '本时段已参加' : '精力或现金不足'}</span> :
              <button className="px-raised" onClick={()=>{setCalendar(false);setSite(d.venueId)}}>赴约</button>}</div>)}
      </section>)}</Dialog>}
    {shop && !summary && <Dialog title={venueById[shop].name} close={()=>setShop('')}>
      {equipment.filter(e=>e.shopId===shop).map(e=><button className="px-raised shop-item" key={e.id}
        disabled={g.equipment.includes(e.id)||g.energy<1||g.cash<gearPrice(g,e)||!slot}
        onClick={()=>{setShop('');send({type:'STROLL_PLACE',placeId:district,activityId:e.id})}}>
        <img src={e.art} alt=""/><span>{e.name} · {e.effect}<br/>{g.equipment.includes(e.id)?'已拥有':'1⚡ · ¥'+gearPrice(g,e)}</span></button>)}
    </Dialog>}
    {!g.pendingCard && (place || g.pendingCityEvent) && <OutingSummary g={g} send={send} place={place} receipt={summary} close={leave}/>}
  </PanelShell>
}
