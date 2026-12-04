import { cityEventById } from '../content/cityEvents'
import { districtById } from '../content/places'
import type { Game } from '../sim/model'
import { Dialog } from './Dialog'
import type { Send } from './Workspace'

export function CityEventDialog({ g, send }: { g: Game; send: Send }) {
  const pending = g.pendingCityEvent
  if (!pending) return null
  const def = cityEventById[pending.eventId]
  const district = districtById[pending.districtId]
  if (!def || !district) return null

  return (
    <Dialog title={`${district.name} · 城市事件`}>
      <div className="city-event-body">
        <div className="city-event-thumb px-inset">
          <img src={district.scene} alt={district.name} />
        </div>
        <h3>{def.title}</h3>
        <p>{def.desc}</p>
        <div className="city-event-choices">
          {def.choices.map(c => {
            const lackEnergy = Boolean(c.energyCost && g.energy < c.energyCost)
            const lackCash = Boolean(c.cashCost && g.cash < c.cashCost)
            const disabled = lackEnergy || lackCash
            return (
              <button
                key={c.id}
                type="button"
                className="px-raised city-choice-btn"
                disabled={disabled}
                onClick={() => send({ type: 'RESOLVE_CITY_EVENT', choiceId: c.id })}
              >
                <strong>{c.label}</strong>
                {c.costText && (
                  <small className={disabled ? 'up' : ''}>
                    {c.costText}{lackEnergy ? '（精力不足）' : lackCash ? '（现金不足）' : ''}
                  </small>
                )}
              </button>
            )
          })}
        </div>
      </div>
    </Dialog>
  )
}
