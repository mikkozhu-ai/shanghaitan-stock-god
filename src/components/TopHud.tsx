import { lotteryOpen } from '../engine/gameReducer'
import { phase } from '../engine/market'
import { equity, INITIAL_CASH, marginWarning } from '../engine/trading'
import type { Game } from '../types/game'
import { Icon, money, percent, tone } from './ui'

export function TopHud({ game, muted, onMute, onHelp, onPaper, onTickets }: {
  game: Game; muted: boolean; onMute: () => void; onHelp: () => void; onPaper: () => void; onTickets: () => void
}) {
  const value = equity(game)
  const delta = value / INITIAL_CASH - 1
  return <header className="hud">
    <div className="hud-top">
      <div className="hud-day"><span>第 <b>{game.day}</b>/30 天</span><small>{phase(game.day)}</small></div>
      <button className="mini-button paper-button" onClick={onPaper}><Icon name="paper" size={16} />早报{!game.newsRead && <i />}</button>
      {lotteryOpen(game.day) && <button className="mini-button ticket-hud" onClick={onTickets} aria-label="今日认购证"><Icon name="ticket" size={17} /></button>}
      <div className="hud-controls">
        <button className="icon" onClick={onMute} aria-pressed={muted} aria-label={muted ? '开启音效' : '静音'}><Icon name={muted ? 'mute' : 'sound'} size={18} /></button>
        <button className="icon" onClick={onHelp} aria-label="帮助"><Icon name="help" size={18} /></button>
      </div>
    </div>
    <div className="hud-equity">
      <div><span>总净资产</span><strong>{money(value)}</strong></div>
      <div className={`change ${tone(delta)}`}>{percent(delta)}</div>
    </div>
    <div className="hud-grid">
      <div><span>可用现金</span><b>{money(game.cash)}</b></div>
      <div><span>配资负债</span><b className={game.debt ? 'up' : ''}>{money(game.debt)}</b></div>
      <div><span>行动点</span><b className="pips" aria-label={`行动点 ${game.points}/2`}>{[1, 2].map(i => <i className={game.points >= i ? 'lit' : ''} key={i} />)}<small>{game.points}/2</small></b></div>
    </div>
    {marginWarning(game) && <div className="risk" role="alert">爆仓预警 · 净资产已降至负债的 25% 或以下</div>}
  </header>
}
