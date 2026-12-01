import { useState } from 'react'
import { stockById } from '../data/stocks'
import { LOT_SIZE, maxBuyLots, quote } from '../engine/trading'
import type { Game, StockId } from '../types/game'
import { ToastLayer } from './ToastLayer'
import { SparklineSvg } from './SparklineSvg'
import { Field, Modal, money, percent, tone, type Dispatch } from './ui'

export function TradeSheet({ game, id, dispatch, onClose, toast }: { game: Game; id: StockId; dispatch: Dispatch; onClose: () => void; toast: string }) {
  const stock = game.stocks[id]
  const definition = stockById[id]
  const held = game.positions[id]
  const basis = held && held.basis / held.shares
  const [side, setSide] = useState<'buy' | 'sell'>('buy')
  const [input, setInput] = useState('1')
  const max = side === 'buy' ? maxBuyLots(game.cash, stock.price) : (held?.shares ?? 0) / LOT_SIZE
  const lots = Number(input)
  const valid = Number.isInteger(lots) && lots > 0 && lots <= max
  const preview = quote(stock.price, valid ? lots : 0)
  const selectSide = (next: 'buy' | 'sell') => { setSide(next); setInput('1') }
  const badges = [...new Map(game.intel.filter(note => note.stock === id && note.day === game.day).reverse().map(note => [note.source, note])).values()]
  return <Modal title={`${definition.name}交易`} onClose={onClose} variant="trade-sheet">
    <div className="sheet-handle" />
    <div className="trade-heading"><div><small>{definition.id} · {definition.sector}</small><h2>{definition.name}</h2></div>
      <div className={tone(stock.change)}><strong>{money(stock.price)}</strong><span>{percent(stock.change)}</span></div></div>
    <p className="trade-intro">{definition.intro}</p>
    {badges.length > 0 && <div className="badges trade-badges">{badges.map(note => <span className={`badge ${tone(note.direction ?? 0)}`} key={note.source}>{note.badge}</span>)}</div>}
    <div className="chart-box"><SparklineSvg detailed data={stock.history} color={`var(--${tone(stock.change)})`} label="近15日股价走势" basis={basis} range={['近 15 日', '当前']} /></div>
    <div className="trade-hold"><span>持有 <b>{held?.shares ?? 0}</b> 股</span><span>持仓成本 <b>{basis === undefined ? '—' : money(basis)}</b></span></div>
    <div className="segmented"><button aria-pressed={side === 'buy'} onClick={() => selectSide('buy')}>买入</button><button aria-pressed={side === 'sell'} onClick={() => selectSide('sell')}>卖出</button></div>
    <div className="trade-order"><Field label="委托手数 · 1手=10股" value={input} onChange={setInput} max={max} />
      <div className="quick">{[.25, .5, 1].map(part => <button className="outline" key={part} disabled={max === 0} onClick={() => setInput(String(Math.max(1, Math.floor(max * part))))}>{part === 1 ? '全仓' : `${part * 100}%`}</button>)}</div></div>
    <div className="trade-preview"><span>成交额 <b>{money(preview.gross)}</b></span><span>手续费 <b>{money(preview.commission)}</b></span><span>{side === 'buy' ? '合计支出' : '预计到账'} <b>{money(side === 'buy' ? preview.cost : preview.proceeds)}</b></span></div>
    <button className="gold full" disabled={!valid} onClick={() => {
      dispatch({ type: 'trade', stock: id, side, lots })
      setInput('1')
    }}>{max === 0 ? (side === 'buy' ? '现金不足 1 手' : '暂无可卖持仓') : valid ? `${side === 'buy' ? '确认买入' : '确认卖出'} · ${lots} 手` : `请输入 1–${max} 手`}</button>
    <ToastLayer text={toast} />
  </Modal>
}
