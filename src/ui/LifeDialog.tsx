import { lifeOptionText } from './lifeOptionText'
import { lifeRequirement, pendingLife } from '../sim/lifeLine'
import type { Game } from '../sim/model'
import { Dialog } from './Dialog'
import type { Send } from './Workspace'
export function LifeDialog({ g, send }: { g: Game; send: Send }) {
  const event = pendingLife(g)
  if (!event) return null
  return <Dialog title={event.title}><div className="city-event-body">
    <p>{event.body}</p><div className="city-event-choices">{event.choices.map((o,index) => {
      const reason = lifeRequirement(g,o)
      return <button className="px-raised city-choice-btn" key={index} disabled={!!reason}
        onClick={() => send({ type:'CHOOSE_LIFE',index })}><strong>{o.label}</strong>
        <small>{lifeOptionText(o) || o.result}</small>{reason && <small>{reason}</small>}</button>
    })}</div></div></Dialog>
}
