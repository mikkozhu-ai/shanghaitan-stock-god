
import { categories } from '../data/assets'
import { weekdays } from '../data/eras'
import type { AssetCategory, AssetId, Game } from '../types/game'
import { directionTone, money, signed, tone } from './ui'

export type NewsFilter = 'all' | AssetCategory | 'reports'
const filters = [{ id: 'all', label: '全部' }, ...categories.map(item => ({ id: item.id, label: item.feed })), { id: 'reports', label: '周报' }] as const
const categoryLabel = (category: AssetCategory | 'macro') =>
  category === 'macro' ? '宏观' : categories.find(item => item.id === category)?.feed

export function NewsTab({ game, running, filter, onFilter, onTrade }: {
  game: Game; running: boolean; filter: NewsFilter; onFilter: (value: NewsFilter) => void; onTrade: (id: AssetId) => void
}) {
  const news = filter === 'reports' ? [] : game.news.filter(item => filter === 'all' || filter === item.category)
  return <section aria-labelledby="news-title">
    <header className="page-heading">
      <div><h2 id="news-title">7×24 实时资讯流</h2><p><i className="signal-dot" data-running={running} />{running ? '实时连线中 · 陆家嘴电讯' : '已暂停 · 陆家嘴电讯'}</p></div>
      <span className="page-count">{filter === 'reports' ? game.reports.length : news.length} 条</span>
    </header>
    <div className="pills news-filters" role="group" aria-label="快讯分类">
      {filters.map(item => <button key={item.id} aria-pressed={item.id === filter} onClick={() => onFilter(item.id)}>{item.label}</button>)}
    </div>
    {filter === 'reports' ? <div className="feed-list">
      {game.reports.length === 0 && <p className="empty">首份周报将在周五收盘后归档。</p>}
      {game.reports.map(report => <article key={report.week} className="feed-card">
        <div className="feed-meta"><time>第 {report.week} 周 周五 15:00</time><span className="news-label">周报</span></div>
        <h3>周度结算 <b className={tone(report.change)}>{signed(report.change)}</b></h3>
        <p className="feed-summary">净资产 {money(report.equity)} · 票息 {money(report.coupons)} · 融资利息 {money(report.interest)}</p>
      </article>)}
    </div> : <div className="feed-list">
      {news.length === 0 && <p className="empty">这个分类还没有快讯。</p>}
      {news.map(item => {
        const id = item.assetId
        const label = item.kind === '宏观' && item.direction !== 'neutral'
          ? item.direction === 'bullish' ? '偏多' : '偏空'
          : item.kind
        return <article key={item.id} className={`feed-card ${item.id === game.news[0]?.id ? 'feed-new' : ''}`}>
          <div className="feed-meta"><time>第 {item.week} 周 {weekdays[item.dayOfWeek - 1]} {item.time}</time>
            <span>{categoryLabel(item.category)}</span><span className={`news-label ${directionTone(item.direction)}`}>{label}</span></div>
          <div className="feed-body"><h3>{item.title}</h3>{id && <button onClick={() => onTrade(id)}>去交易 →</button>}</div>
        </article>
      })}
    </div>}
  </section>
}
