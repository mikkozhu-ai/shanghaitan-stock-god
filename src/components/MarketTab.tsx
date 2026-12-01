import { moodHeadline } from '../data/newsTemplates'
import { stocks } from '../data/stocks'
import { SUBSCRIPTION_DAYS, lotteryOpen } from '../engine/gameReducer'
import type { Game, StockId } from '../types/game'
import { SparklineSvg } from './SparklineSvg'
import { Icon, money, percent, tone } from './ui'

export function MarketTab({ game, onTrade, onTickets }: { game: Game; onTrade: (id: StockId) => void; onTickets: () => void }) {
  const next = SUBSCRIPTION_DAYS.find(day => day >= game.day)
  const breadth = stocks.filter(stock => game.stocks[stock.id].change > 0).length
  const falling = stocks.filter(stock => game.stocks[stock.id].change < 0).length
  return <>
    <div className="market-bulletin"><span><i /> 营业部快讯</span><strong>{moodHeadline(game.mood).title}</strong><small><b className="up">{breadth} 涨</b> · <b className="down">{falling} 跌</b></small></div>
    {next && <button className={`ticket-banner ${lotteryOpen(game.day) ? 'ticket-open' : ''}`} onClick={onTickets}>
      <Icon name="ticket" /><span><b>1992 股票认购证</b><small>{next === game.day ? '今日开放 · 明日摇号' : `距第 ${next} 日申购还有 ${next - game.day} 天`}</small></span><Icon name="right" size={16} />
    </button>}
    <div className="section-title"><div><h1>西康路行情</h1><small>沪上六股</small></div><span>现价 / 涨跌幅</span></div>
    <div className="stock-list">
      {stocks.map(definition => {
        const stock = game.stocks[definition.id]
        const position = game.positions[definition.id]
        const badgeInfo = [...new Map(game.intel.filter(note => note.day === game.day && note.stock === definition.id).reverse()
          .map(note => [note.source, note])).values()]
        return <button className="stock-card" key={definition.id} onClick={() => onTrade(definition.id)}>
          <span className="stock-name"><strong>{definition.name}</strong><small>{definition.id} <i /> {definition.sector}</small>
            {(badgeInfo.length > 0 || position) && <span className="badges">
              {badgeInfo.map(note => <span className={`badge ${tone(note.direction ?? 0)}`} key={note.source}>{note.badge}</span>)}
              {position && <span className="badge">持 {position.shares / 10} 手</span>}
            </span>}
          </span>
          <SparklineSvg data={stock.history.slice(-10)} color={`var(--${tone(stock.change)})`} label={`${definition.name}走势`} />
          <span className={`stock-value ${tone(stock.change)}`}><strong>{money(stock.price)}</strong><small className="change">{percent(stock.change)}</small></span>
          <Icon name="right" size={13} />
        </button>
      })}
    </div>
  </>
}
