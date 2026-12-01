
import { eventById } from '../data/events'
import type { Game } from '../types/game'
import { Modal, signed, tone, type Dispatch } from './ui'

export function EventModal({ game, dispatch }: { game: Game; dispatch: Dispatch }) {
  const story = game.event ? eventById.get(game.event) : undefined
  if (!story) return null
  return <Modal title={story.title} variant="event-modal">
    <p className="eyebrow">上海 · 浦东商战</p>
    <h2>{story.title}</h2>
    <p className="event-place">{story.place}</p>
    <p className="event-body">{story.body}</p>
    <div className="event-choices">{story.choices.map((choice, index) => <button className={index ? 'outline' : 'gold'} disabled={game.cash + (choice.cash ?? 0) < 0}
      key={choice.label} onClick={() => dispatch({ type: 'choose', choice: index })}>
      <span>{choice.label}</span>{choice.cash ? <small>{signed(choice.cash)}</small> : null}
    </button>)}</div>
    <small className={tone(0)}>时间已暂停 · 抉择后返回盘面</small>
  </Modal>
}
