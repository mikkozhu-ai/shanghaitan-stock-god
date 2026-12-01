import { achievements, endings } from '../data/endings'
import type { Archive } from '../engine/storage'
import type { Game } from '../types/game'
import { Icon, money, percent } from './ui'

export function ProfileTab({ archive, game, onRestart, onHome }: { archive: Archive; game?: Game; onRestart?: () => void; onHome?: () => void }) {
  const records = [...archive.history].sort((a,b) => b.equity - a.equity)
  const unlocked = new Set(records.map(record => record.ending))
  return <>
    <div className="section-title"><div><h1>{game ? '个人档案' : '结局图鉴'}</h1><small>申城证券营业部存档</small></div>{onHome && <button className="outline compact" onClick={onHome}>返回封面</button>}</div>
    {game && <div className="panel overview profile-stats"><div><small>海派声望</small><strong>{game.reputation}</strong></div><div><small>成交次数</small><strong>{game.trades}</strong></div><div><small>卖出胜率</small><strong>{game.sales ? percent(game.wins / game.sales).replace('+','') : '—'}</strong></div></div>}
    <div className="section-title"><div><h2>成就徽章</h2></div><span>{archive.medals.length}/8</span></div>
    <div className="medals">{achievements.map(medal => <article key={medal.id} className={`panel medal ${archive.medals.includes(medal.id) ? 'earned' : ''}`}>
      <div className="medal-icon">{medal.glyph}</div><div><b>{medal.title}</b><small>{medal.detail}</small></div>
    </article>)}</div>
    <div className="section-title"><div><h2>六种结局</h2></div><span>{unlocked.size}/6</span></div>
    <div className="panel record-list">{endings.map(ending => <div key={ending.id}><span><strong>{ending.seal}</strong><small>{ending.title}</small></span><span className={unlocked.has(ending.id) ? 'earned-label' : ''}>{unlocked.has(ending.id) ? '已解锁' : '未解锁'}</span></div>)}</div>
    <div className="section-title"><div><h2>历史战绩榜</h2></div><span>按净资产排序</span></div>
    {records.length ? <div className="panel record-list">{records.map((record, i) => <div key={record.id}><span><strong>{i + 1}. {endings.find(ending => ending.id === record.ending)?.seal}</strong><small>第 {record.day} 日 · {record.trades} 笔成交</small></span><b>{money(record.equity)}</b></div>)}</div>
      : <p className="empty"><Icon name="award" size={17} /> 完成一局后，战绩会登在这里。</p>}
    {onRestart && <button className="outline full compact profile-restart" onClick={onRestart}>重新开局</button>}
  </>
}
