import { districts, venues, type District, type DistrictId } from '../content/places'
import { roster, type Npc } from '../content/roster'
import type { Game } from '../sim/model'
import { eligible } from '../sim/stats'
import { activeWeekendSpecial, districtFamiliarity, weekendSightingsForWeek } from '../sim/weekend'
import { faceBoxImgStyle } from './format'
import { ListRow } from './ListRow'
import { PixelIcon } from './Visuals'

export function unlockableInDistrict(g: Game, district: District): Npc[] {
  return roster.filter(n => n.district === district.name && !g.contacts[n.id] && eligible(g, n))
}

function hasNightVenue(districtId: DistrictId): boolean {
  return venues.some(v => v.districtId === districtId && v.nightOnly)
}

export function StrollMap({
  g,
  selected,
  onSelect,
}: {
  g: Game
  selected: DistrictId
  onSelect: (id: DistrictId) => void
}) {
  const isNight = g.session === 'night'
  const isWeekend = g.phase === 'weekend'
  const sightings = isWeekend ? weekendSightingsForWeek(g) : []

  return (
    <aside className="panel-list stroll-left" aria-label="上海城区地图与列表">
      <div className="stroll-map-box px-inset">
        <img src="./art/ui/stroll-map.png" alt="上海城区像素地图" className="stroll-map-img" />
        {districts.map(d => {
          const active = d.id === selected
          const avail = unlockableInDistrict(g, d)
          const nightOpen = (isNight || isWeekend) && hasNightVenue(d.id)
          const wk = activeWeekendSpecial(g, d.id)
          const sightedHere = sightings.filter(s => s.districtId === d.id)
          return (
            <button
              key={d.id}
              type="button"
              className={`map-pin${active ? ' is-selected' : ''}${wk ? ' has-weekend' : ''}`}
              style={{ left: `${d.mapPos.x}%`, top: `${d.mapPos.y}%` }}
              aria-pressed={active}
              onClick={() => onSelect(d.id)}
              title={`${d.name}${wk ? ` · 周末特色：${wk.title}` : ''}${sightedHere.length ? ` · 今日出没 ${sightedHere.length} 人` : ''}`}
            >
              <span className="pin-sq" aria-hidden="true" />
              <span className="pin-label">{d.name}</span>
              {wk && <span className="pin-wk-star" title={wk.title}>★</span>}
              {nightOpen && <span className="pin-moon" title="夜场营业中"><PixelIcon name="moon" /></span>}
              {avail.length > 0 && (
                <span className="pin-dots" aria-hidden="true">
                  {avail.slice(0, 4).map(n => (
                    <i key={n.id} className={`tier-dot dot-${n.tier}`} />
                  ))}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {isWeekend && sightings.length > 0 && (
        <div className="weekend-sightings" aria-label="周末今日出没">
          <small>周末出没</small>
          <div className="sighting-chips">
            {sightings.map(s => (
              <button
                key={s.npc.id}
                type="button"
                className={`sighting-chip tier-sil-${s.npc.tier}`}
                onClick={() => onSelect(s.districtId)}
                title={`点击前往 ${s.npc.district} 蹲点`}
              >
                <span className="sighting-face"><img src={s.npc.portrait} alt="" className="sil-portrait" style={faceBoxImgStyle(s.npc.faceBox)} /></span>
                <span>{s.npc.district}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <nav className="district-list" aria-label="六大城区">
        {districts.map(d => {
          const avail = unlockableInDistrict(g, d)
          const wk = activeWeekendSpecial(g, d.id)
          const fam = districtFamiliarity(g, d.id)
          return (
            <ListRow
              key={d.id}
              selected={d.id === selected}
              title={d.name}
              subtitle={wk ? `★ ${wk.badge}` : `熟络 ${fam.visits}`}
              info={
                <span className="district-info">
                  {avail.length > 0 ? (
                    <>
                      <span>可结识 {avail.length}</span>
                      <span className="pin-dots">
                        {avail.slice(0, 4).map(n => <i key={n.id} className={`tier-dot dot-${n.tier}`} />)}
                      </span>
                    </>
                  ) : (
                    <small>已摸透</small>
                  )}
                </span>
              }
              onClick={() => onSelect(d.id)}
            />
          )
        })}
      </nav>
    </aside>
  )
}
