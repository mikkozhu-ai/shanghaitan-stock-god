
import { contacts, contactById } from '../data/contacts'
import { achievements, endings } from '../data/endings'
import type { Archive } from '../engine/storage'
import type { Game } from '../types/game'
import { directionTone, Icon, money, type Dispatch } from './ui'

export function ProfileTab({ archive, game, dispatch, onRestart, onHome }: {
  archive: Archive; game?: Game; dispatch?: Dispatch; onRestart?: () => void; onHome?: () => void
}) {
  return <section aria-labelledby="profile-title">
    <header className="page-heading">
      <div><h2 id="profile-title">{game ? '浦江圈' : '结局与战绩'}</h2><p>{game ? `海派声望 ${game.reputation} · 本周行动点 ${game.points}/3` : '陆家嘴财经人物档案'}</p></div>
      {onHome && <button className="outline compact" onClick={onHome}>返回开屏</button>}
    </header>
    {game && <>
      <div className="contact-list">{contacts.map(contact => <article className="panel contact-card" key={contact.id}>
        <div className="contact-initial">{contact.initials}</div>
        <div className="contact-info"><h3>{contact.name} <small>Lv.{game.contacts[contact.id]}</small></h3><span>{contact.role}</span><p>{contact.detail}</p></div>
        <button className="outline compact" disabled={game.points === 0} onClick={() => dispatch?.({ type: 'visit', contact: contact.id })}>
          拜访<span>−1 点</span>
        </button>
      </article>)}</div>
      <h3 className="section-title">个人情报记事本</h3>
      {game.intel.length === 0 && <p className="empty">拜访联系人后，研报将在这里留档。</p>}
      <div className="feed-list intel-list">{game.intel.map(note => <article className="feed-card" key={note.id}>
        <div className="feed-meta"><b>{contactById[note.contact].name}</b><span>第 {note.week} 周展望</span>
          {note.badge && <span className={`news-label ${directionTone(note.direction)}`}>{note.badge}</span>}</div>
        <p>{note.text}</p>
      </article>)}</div>
    </>}
    <h3 className="section-title">成就徽章 <small>{archive.medals.length}/{achievements.length}</small></h3>
    <div className="medal-list">{achievements.map(item => {
      const earned = archive.medals.includes(item.id)
      return <article className="panel medal" data-earned={earned} key={item.id}>
        <Icon name="award" size={17} /><div><b>{item.title}</b><small>{item.detail}</small></div>
        <span className="medal-state">{earned ? '已获得' : '待解锁'}</span>
      </article>
    })}</div>
    <h3 className="section-title">历史战绩</h3>
    {archive.history.length === 0 && <p className="empty">完成一局后，战绩将在这里留档。</p>}
    <div className="feed-list">{[...archive.history].sort((a, b) => b.equity - a.equity).map(result => <article className="feed-card archive-row" key={result.id}>
      <span>{endings.find(item => item.id === result.ending)?.title}<small>第 {result.week} 周收官</small></span>
      <b>{money(result.equity)}</b>
    </article>)}</div>
    {!game && <>
      <h3 className="section-title">结局图鉴</h3>
      <div className="feed-list">{endings.map(ending => <article className="feed-card archive-row" key={ending.id}>
        <span>{ending.title}</span><b>{ending.id === 'bust' ? '≤ ¥0' : ending.id === 'rookie' ? '> ¥0' : `≥ ${money(ending.floor)}`}</b>
      </article>)}</div>
    </>}
    {onRestart && <button className="outline full restart" onClick={onRestart}>重新开局</button>}
  </section>
}
