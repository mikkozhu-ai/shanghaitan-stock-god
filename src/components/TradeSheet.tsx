
import { useState } from 'react'
import { assetById } from '../data/assets'
import { activeIntel } from '../engine/gameReducer'
import { amountValid, maxBuyLots, quote, ruleFor } from '../engine/trading'
import type { AssetId, Game } from '../types/game'
import { SparklineSvg } from './SparklineSvg'
import { directionTone, Field, Modal, money, percent, tone, weekMove, type Dispatch } from './ui'

export function TradeSheet({ game, id, dispatch, onClose, toast }: {
  game: Game; id: AssetId; dispatch: Dispatch; onClose: () => void; toast: string
}) {
  const market = game.market[id]
  const asset = assetById[id]
  const rule = ruleFor(id)
  const held = game.positions[id]
  const basis = held && held.basis / held.units
  const change = weekMove(game, id)
  const note = activeIntel(game, id)
  const [side, setSide] = useState<'buy' | 'sell'>('buy')
  const [input, setInput] = useState('1')
  const max = side === 'buy' ? maxBuyLots(id, game.cash, market.price) : (held?.units ?? 0) / rule.units
  const lots = Number(input)
  const valid = amountValid(lots) && lots <= max
  const preview = quote(id, market.price, valid ? lots : 0)
  const data = game.dayOfWeek > 0 ? [...market.history, market.price].slice(-20) : market.history
  const selectSide = (next: 'buy' | 'sell') => { setSide(next); setInput('1') }

  return <Modal title={`${asset.name}交易`} onClose={onClose} variant="trade-sheet">
    <div className="sheet-handle" aria-hidden="true" />
    <div className="trade-heading"><div><small>{asset.code} · {rule.label}</small><h2>{asset.name}</h2></div>
      <div className={tone(change)}><strong>{money(market.price)}</strong><span>{percent(change)}</span></div></div>
    <p className="trade-intro">{asset.profile} {note?.badge && <span className={`intel-tag ${directionTone(note.direction)}`}>{note.badge}</span>}</p>
    <div className="chart-box">
      <SparklineSvg detailed data={data} color={`var(--${tone(change)})`} label={`${asset.name}周度走势及成本线`}
        basis={basis} range={[`第 ${Math.max(0, game.week - data.length + (game.dayOfWeek ? 1 : 0))} 周`, '当前']} />
    </div>
    <div className="trade-hold"><span>持有 <b>{held?.units ?? 0}</b> {rule.unit}</span>
      <span>可用现金 <b>{money(game.cash)}</b></span></div>
    <div className="category-tabs trade-side" role="group" aria-label="交易方向">
      <button aria-pressed={side === 'buy'} onClick={() => selectSide('buy')}>买入</button>
      <button aria-pressed={side === 'sell'} onClick={() => selectSide('sell')}>卖出</button>
    </div>
    <div className="trade-order">
      <Field label={rule.units > 1 ? `数量 · 1${rule.lot} = ${rule.units}${rule.unit}` : `数量 · ${rule.lot}`} value={input} onChange={setInput} max={max} />
      <div className="quick">{[.25, .5, 1].map(part => <button className="outline" key={part} disabled={max === 0}
        onClick={() => setInput(String(Math.max(1, Math.floor(max * part))))}>{part === 1 ? '全仓' : `${part * 100}%`}</button>)}</div>
    </div>
    <div className="trade-preview">
      <span>成交额 <b>{money(preview.gross)}</b></span><span>佣金 <b>{money(preview.commission)}</b></span>
      <span>{side === 'buy' ? '合计支出' : '预计到账'} <b>{money(side === 'buy' ? preview.cost : preview.proceeds)}</b></span>
    </div>
    <button className="gold full" disabled={!valid} onClick={() => { dispatch({ type: 'trade', assetId: id, side, lots }); setInput('1') }}>
      {max === 0 ? (side === 'buy' ? `现金不足 1 ${rule.lot}` : '暂无可卖持仓')
        : valid ? `确认${side === 'buy' ? '买入' : '卖出'} · ${lots} ${rule.lot}` : `请输入 1–${max} ${rule.lot}`}
    </button>
    <p className="sheet-status" role="status">{toast}</p>
  </Modal>
}
