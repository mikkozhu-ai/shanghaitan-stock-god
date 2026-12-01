
import { eraFor, TOTAL_WEEKS, weekdays } from '../data/eras'
import { equity, INITIAL_CASH, marginWarning } from '../engine/trading'
import type { Game } from '../types/game'
import { Icon, money, percent, tone } from './ui'

export function TopHud({ game, running, speed, muted, onPlay, onSpeed, onSkip, onMute }: {
  game: Game; running: boolean; speed: 1 | 2; muted: boolean
  onPlay: () => void; onSpeed: () => void; onSkip: () => void; onMute: () => void
}) {
  const era = eraFor(game.week)
  const net = equity(game)
  const gain = net / INITIAL_CASH - 1
  return <header className="hud">
    <div className="hud-top">
      <div className="hud-clock"><b>第 {game.week}/{TOTAL_WEEKS} 周</b><span> · {weekdays[Math.max(0, game.dayOfWeek - 1)]} · {era.year}</span></div>
      <div className="flow-controls" role="group" aria-label="时间流控制">
        <button aria-label={running ? '暂停时间流' : '播放时间流'} onClick={onPlay}>{running ? '⏸' : '▶'}</button>
        <button aria-label={`当前 ${speed} 倍速，切换至 ${speed === 1 ? 2 : 1} 倍速`} onClick={onSpeed}>{speed}x</button>
        <button onClick={onSkip}><span aria-hidden="true">⏭</span> 下周</button>
        <button aria-label={muted ? '开启声音' : '静音'} onClick={onMute}><Icon name={muted ? 'mute' : 'sound'} size={16} /></button>
      </div>
    </div>
    <div className="era-line"><span className="signal-dot" data-running={running} />{era.title}</div>
    <div className="hud-equity">
      <div className="hud-net"><span>总净资产</span><strong>{money(net)}</strong></div>
      <span className={`return-chip ${tone(gain)}`}>{percent(gain)}</span>
    </div>
    <div className="hud-details">
      <span>可用现金 <b>{money(game.cash)}</b></span>
      {game.debt > 0 && <span>负债 <b>{money(game.debt)}</b></span>}
      <span className="hud-points">行动点 <b>{game.points}/3</b></span>
    </div>
    {marginWarning(game) && <p className="risk" role="status">融资风险预警 · 净资产已低于或等于负债的 25%</p>}
  </header>
}
