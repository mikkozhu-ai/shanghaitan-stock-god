import { contacts } from '../data/contacts'
import { lotteryOpen, visitFee } from '../engine/gameReducer'
import type { Game } from '../types/game'
import { money, type Dispatch } from './ui'

export function HuangheTab({ game, dispatch, onFinancing }: { game: Game; dispatch: Dispatch; onFinancing: () => void }) {
  return <>
    <div className="section-title"><div><h1>黄河路人脉</h1><small>至真园 · 大户室 · 弄堂口</small></div><span>行动点 {game.points}/2</span></div>
    <div className="contacts">
      {contacts.map(contact => {
        const fee = visitFee(game, contact.id)
        const level = game.contacts[contact.id]
        return <article className="panel contact" key={contact.id}>
          <div className="contact-top"><div className="avatar" style={{ color: contact.color }}>{contact.glyph}</div><div><small>{contact.role}</small><h2>{contact.name}</h2></div><span className="level" aria-label={`好感等级 ${level}`}>Lv.{level}<small>{'◆'.repeat(level)}{'◇'.repeat(5 - level)}</small></span></div>
          <p>{contact.detail}</p>
          <button className="outline contact-action" disabled={!game.points || game.cash < fee} onClick={() => dispatch({ type:'visit', contact:contact.id })}>{contact.action}<span>1 点 · {money(fee)}</span></button>
          {contact.id === 'uncle' && <button className="text-button inline-link" onClick={onFinancing}>到钱庄办理过桥配资 ›</button>}
          {contact.id === 'kid' && lotteryOpen(game.day) && <button className="gold contact-action" disabled={game.boosted || !game.points || game.cash < 200} onClick={() => dispatch({ type:'visit', contact:'kid', queue:true })}>{game.boosted ? '已排队 · 中签率 45%' : '通宵排队买认购证'}{!game.boosted && <span>1 点 · {money(200)}</span>}</button>}
        </article>
      })}
    </div>
    <div className="section-title"><div><h2>情报记事本</h2></div></div>
    <section className="panel intel">{game.intel.length ? game.intel.map((note, i) => <article key={i}><small>第 {note.day} 日 · {note.source}</small><p>{note.text}</p></article>) : <p>拜访人物之后，口信会抄进这里。</p>}</section>
  </>
}
