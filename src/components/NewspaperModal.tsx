import { moodHeadline, newsTemplates } from '../data/newsTemplates'
import { stockById } from '../data/stocks'
import type { Game } from '../types/game'
import { Modal, tone } from './ui'

export function NewspaperModal({ game, onClose }: { game: Game; onClose: () => void }) {
  const mood = moodHeadline(game.mood)
  return <Modal title="申城证券早报" onClose={onClose} variant="newsprint">
    <div className="masthead"><small>一九九二年 · 第 {game.day} 号</small><h2>申城证券早报</h2><div><span>西康路特派</span><span>开盘前发行</span></div></div>
    <article className="news-lead"><small>大势头条</small><h3>{mood.title}</h3><p>{mood.detail} 本版消息将于下一次收盘后兑现。</p></article>
    <div className="news-stories">{game.pendingCatalysts.slice(0, 2).map((catalyst, i) => {
      const stock = stockById[catalyst.stock]
      return <article key={catalyst.stock}>
        <small>{i === 0 ? '行业风声' : '市井快线'} / {stock.sector}</small>
        <h3>{newsTemplates[stock.id][catalyst.pct > 0 ? 'up' : 'down']}</h3>
        <p className={tone(catalyst.pct)}><b>{stock.name} · {catalyst.pct > 0 ? '次日利好' : '次日利空'}</b></p>
      </article>
    })}</div>
    <button className="paper-cta full" onClick={onClose}>合上早报</button>
  </Modal>
}
