import { eventById } from '../data/events'
import type { Game } from '../types/game'
import { Modal, money, type Dispatch } from './ui'

export function EventModal({ game, dispatch }: { game: Game; dispatch: Dispatch }) {
  const story = game.event && eventById[game.event]
  if (!story && !game.eventResult) return null
  return <Modal title="黄河路商战" variant="newsprint event-paper">
    <div className="masthead"><small>第 {game.day} 交易日 · 黄河路商战</small><h2>{story ? '弄堂急电' : '回执已到'}</h2></div>
    {story ? <><h3>{story.title}</h3><p>{story.text}</p><div className="event-options">{story.choices.map((choice, i) =>
      <button className="paper-cta" disabled={game.cash + (choice.cash ?? 0) < 0} key={choice.label} onClick={() => dispatch({type:'choose', choice:i})}>{choice.label}{game.cash + (choice.cash ?? 0) < 0 && '（现金不足）'}</button>)}</div></>
      : <><p>{game.eventResult}</p><button className="paper-cta full" onClick={() => dispatch({type:'dismissEventResult'})}>回到营业部</button></>}
  </Modal>
}

export function LotteryModal({ lottery, onClose }: { lottery: NonNullable<Game['lottery']>; onClose: () => void }) {
  return <Modal title="认购证开奖" variant="newsprint event-paper">
    <div className="masthead"><small>第 {lottery.day} 交易日 · 摇号公告</small><h2>{lottery.wins ? '中签喜报' : '摇号结果'}</h2></div>
    <div className="lottery-amount"><small>兑付到账</small><strong>{money(lottery.payout)}</strong></div>
    <p>本期共买 {lottery.tickets} 张，中签 {lottery.wins} 张。{lottery.wins ? '奖金已计入现金和已实现盈亏。' : '未中签的凭证已作废。'}</p>
    <button className="paper-cta full" onClick={onClose}>收起公告</button>
  </Modal>
}
