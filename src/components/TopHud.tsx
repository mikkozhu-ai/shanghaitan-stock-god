
import { TOTAL_WEEKS } from '../data/eras'
import { timelineDate } from '../engine/macro'
import { equity, INITIAL_CASH, marginWarning } from '../engine/trading'
import type { Game } from '../types/game'
import { Icon, money, percent, tone } from './ui'

export function TopHud({ game, running, speed, muted, onPlay, onSpeed, onSkip, onMute }: {
  game: Game; running: boolean; speed: 1 | 2 | 4; muted: boolean
  onPlay: () => void; onSpeed: () => void; onSkip: () => void; onMute: () => void
}) {
  const date = timelineDate(game.week)
  const net = equity(game)
  const base = game.equityHistory[0] || INITIAL_CASH
  const gain = net / base - 1
  return <header className="hud">
    <div className="hud-top">
      <div className="hud-player"><img className="pixel-art" src={`./art/${game.avatar ?? 'avatar_coder.jpg'}`} alt="玩家头像"/><div><b>{game.playerName ?? '陈默'} · {game.age ?? 24}岁 · {({heir:'本地二代',coder:'张江码农',broker:'券商牛马',host:'KTV男模'} as Record<string,string>)[game.origin ?? 'coder']}</b><span>{date.year}年{date.month}月 W{date.weekOfMonth} · {game.week}/{TOTAL_WEEKS}</span></div></div>
      <div className="flow-controls" role="group" aria-label="时间流控制">
        <button aria-label={running ? '暂停时间流' : '播放时间流'} onClick={onPlay}>{running ? '⏸' : '▶'}</button>
        <button aria-label={`当前 ${speed} 倍速，切换速度`} onClick={onSpeed}>{speed}x</button>
        <button onClick={onSkip}><span aria-hidden="true">⏭</span> 下月</button>
        <button aria-label={muted ? '开启声音' : '静音'} onClick={onMute}><Icon name={muted ? 'mute' : 'sound'} size={16} /></button>
      </div>
    </div>
    <div className="era-line"><span className="signal-dot" data-running={running} />{game.intel.find(note=>note.text.startsWith('周期情报：'))?.text.slice(0,36) ?? '宏观迷雾 · 需研判'}</div>
    <div className="hud-equity">
      <div className="hud-net"><span>总净资产</span><strong>{money(net)}</strong></div>
      <span className={`return-chip ${tone(gain)}`}>{percent(gain)}</span>
    </div>
    <div className="hud-details">
      <span>可用现金 <b>{money(game.cash)}</b></span>
      {(game.debt+(game.properties??[]).reduce((sum,item)=>sum+item.loan,0)) > 0 && <span>总负债 <b>{money(game.debt+(game.properties??[]).reduce((sum,item)=>sum+item.loan,0))}</b></span>}
      <span className="hud-points">牌局 <b>{game.pokerChances ?? 0}</b></span>
    </div>
    {marginWarning(game) && <p className="risk" role="status">融资风险预警 · 净资产已低于或等于负债的 25%</p>}
  </header>
}
