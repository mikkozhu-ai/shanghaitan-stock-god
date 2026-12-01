
import { assets, categories } from '../data/assets'
import { activeIntel } from '../engine/gameReducer'
import type { AssetCategory, AssetId, Game, StockRegion } from '../types/game'
import { SparklineSvg } from './SparklineSvg'
import { properties } from '../data/properties'
import { directionTone, Icon, money, percent, tone, weekMove } from './ui'

const regions = [
  { id: 'all', label: '全部' }, { id: 'cn_stock', label: '沪深A股' }, { id: 'global_stock', label: '海外股票' },
] as const
export type RegionFilter = 'all' | StockRegion

export function MarketTab({ game, category, region, onCategory, onRegion, onTrade, onNews, onBuyProperty, onSellProperty }: {
  game: Game; category: AssetCategory; region: RegionFilter
  onCategory: (value: AssetCategory) => void; onRegion: (value: RegionFilter) => void
  onTrade: (id: AssetId) => void; onNews: () => void
  onBuyProperty?: (id: 'SHP01'|'SHP02'|'SHP03', mortgage: boolean) => void; onSellProperty?: (id:'SHP01'|'SHP02'|'SHP03')=>void
}) {
  const bulletin = game.news[0]
  const rows = assets.filter(asset => asset.category === category &&
    (category !== 'stocks' || region === 'all' || asset.region === region))
  return <section aria-label="资产交易">
    <div className="ticker">
      <span className={`ticker-mark ${bulletin ? directionTone(bulletin.direction) : ''}`}>⚡ {bulletin?.kind ?? '电讯'}</span>
      <button className="ticker-headline" onClick={() => bulletin?.assetId ? onTrade(bulletin.assetId) : onNews()} title={bulletin?.title}>
        {bulletin?.title ?? '实时电讯 · 等待开盘'}
      </button>
      <button className="ticker-link" onClick={onNews}>查看快讯 <Icon name="right" size={12} /></button>
    </div>
    <div className="category-tabs" role="group" aria-label="交易资产分类">
      {categories.map(item => <button key={item.id} aria-pressed={item.id === category} onClick={() => onCategory(item.id)}>{item.label}</button>)}
    </div>
    {category === 'stocks' && <div className="pills" role="group" aria-label="股票地区筛选">
      {regions.map(item => <button key={item.id} aria-pressed={item.id === region} onClick={() => onRegion(item.id)}>{item.label}</button>)}
    </div>}
    {category === 'property' && <div className="market-list">{properties.map(home=>{
      const owned=game.properties?.find(item=>item.id===home.id)
      const price=game.propertyPrices?.[home.id]??home.price, down=Math.round(price*home.down)
      return <article className="panel property-card" key={home.id}><div><strong>{home.name}</strong><small>{home.id} · 市价 ¥{price.toLocaleString()}</small><small>首付 ¥{down.toLocaleString()} · 月供 ¥{home.payment.toLocaleString()} · 月租 ¥{home.rent.toLocaleString()}</small></div>
      {owned?<button className="outline compact" onClick={()=>onSellProperty?.(home.id)}>卖出结清</button>:<div className="property-actions"><button className="outline compact" disabled={game.cash<down} onClick={()=>onBuyProperty?.(home.id,true)}>{game.cash<down?'首付不足':'按揭'}</button><button className="gold compact" disabled={game.cash<price} onClick={()=>onBuyProperty?.(home.id,false)}>{game.cash<price?'全款不足':'全款'}</button></div>}</article>
    })}</div>}
    {category!=='property'&&<div className="market-labels"><span>标的 / 代码</span><span>周度走势</span><span>现价 / 周涨跌</span></div>}
    <div className="market-list">{rows.map(asset => {
      const quote = game.market[asset.id]
      const held = game.positions[asset.id]
      const note = activeIntel(game, asset.id)
      const change = weekMove(game, asset.id)
      const data = game.dayOfWeek > 0 ? [...quote.history, quote.price].slice(-20) : quote.history
      return <button className="market-row" key={asset.id} onClick={() => onTrade(asset.id)} aria-label={`交易 ${asset.name}`}>
        <div className="asset-identity">
          <strong>{asset.name}</strong>
          <span className="asset-code">{asset.code}{held && <span className="held-tag">持仓</span>}</span>
          <small>{asset.profile}</small>
          {note?.badge && <span className={`intel-tag ${directionTone(note.direction)}`}>{note.badge}</span>}
        </div>
        <SparklineSvg data={data} color={`var(--${tone(change)})`} label={`${asset.name}周度走势`} />
        <div className="asset-quote">
          <strong key={`${bulletin?.id ?? 'open'}-${quote.price}`} className={quote.tickChange ? `flash-${tone(quote.tickChange)}` : ''}>{money(quote.price)}</strong>
          <span className={tone(change)}>{percent(change)}</span>
        </div>
      </button>
    })}</div>
  </section>
}
