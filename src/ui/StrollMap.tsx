import { circles } from '../content/growth'
import { districts, venues, venueById, type DistrictId } from '../content/places'
import { calendarFor } from '../sim/cityCalendar'
import { outingSlot, requiredCircle, stopLabel } from '../sim/outingClock'
import type { Game } from '../sim/model'

export function StrollMap({g,selected,onSelect}: {g:Game; selected:DistrictId; onSelect:(id:DistrictId)=>void}) {
  const entries = [...calendarFor(g.seed,g.week),...g.outing.dinners.filter(d=>d.week===g.week)]
  return <aside className="panel-list outing-map" data-slot={outingSlot(g) ?? 'trading'} aria-label="上海城区地图">
    <img src="./art/ui/stroll-map.png" alt="上海城区像素地图"/>
    {districts.map(d=>{
      const activity=entries.find(e=>venueById[e.venueId].districtId===d.id)
      return <button className="map-pin" key={d.id} data-district={d.id} aria-pressed={d.id===selected}
        style={{left:d.mapPos.x+'%',top:d.mapPos.y+'%'}} onClick={()=>onSelect(d.id)}>
        <span className="pin-label">{d.name}</span>{activity && <small>{stopLabel(activity)}</small>}
        <span className="map-venues">{venues.filter(v=>v.districtId===d.id && v.id!=='halfMarathon').map(v=>
          <i key={v.id} title={v.name + (requiredCircle(g,v)>g.circle ? ' · 需要'+circles[requiredCircle(g,v)].title : '')} data-locked={requiredCircle(g,v)>g.circle}/>)}</span>
      </button>
    })}
  </aside>
}
