import { useState } from 'react'
import type { Asset } from '../content/assets'
import { clock, itemById, type Game, type Side } from '../sim/model'
import { dividendRate } from '../sim/dividends'
import { BARS_PER_DAY, marketClosure } from '../sim/calendar'
import { hasStatUnlock } from '../sim/statUnlocks'
import { profit, quoteOrder, sizes, type Size } from '../sim/trading'
import { change, percent, quotePrice, tone, yuan } from './format'
import { IntelStrip } from './IntelStrip'
import { PixelIcon } from './Visuals'
import { completedBars } from './MarketGrid'
import { SparklineSvg, type SparkPreview } from './SparklineSvg'
import type { Send } from './Workspace'

export function LeftTradingDesk({
  g,
  a,
  send,
  highlightSignalId,
  onOpenMail,
}: {
  g: Game
  a: Asset
  send: Send
  highlightSignalId?: string
  onOpenMail?: (mailId: string) => void
}) {
  const [size, setSize] = useState<Size>(.25)
  const q = g.quotes[a.id], position = g.positions[a.id], home = g.homes[a.id]
  const closure = marketClosure(a.category, g), pct = change(q)
  const order = quoteOrder(g, a.id, position?.side ?? 'long', 1, size)
  const trade = (side: Side) => send({ type: 'trade', id: a.id, side, lev: 1, size })
  function orderButton(side: Side, label: string) {
    return <button className={'px-raised ' + side} disabled={!!closure} onClick={() => trade(side)}>{label}</button>
  }
  const posPnl = position ? profit(position, q.price) : 0
  const posRetPct = position && position.entry * position.qty > 0 ? (posPnl / (position.entry * position.qty)) * 100 : 0
  const intensity = Math.abs(posRetPct) >= 12 ? 'pnl-strong' : Math.abs(posRetPct) >= 4 ? 'pnl-mid' : 'pnl-mild'
  const showMa5 = hasStatUnlock(g, 'ability', 25)
  const showFlow = hasStatUnlock(g, 'ability', 100)
  const recent = q.history.slice(-5)
  const ma5 = recent.length ? recent.reduce((s, v) => s + v, 0) / recent.length : q.price
  const flowBias = q.steps[g.tick] ?? 0
  const flowLabel = flowBias > 0.004 ? '主力净流入' : flowBias < -0.004 ? '主力净流出' : '资金观望'

  const now = clock(g)
  const activeEff = g.effects.find(e => e.assetId === a.id && e.until > now)
  let sparkPreview: SparkPreview | null = null
  if (activeEff) {
    const cDef = itemById[activeEff.id as keyof typeof itemById]
    const daysLeft = Math.max(1, Math.ceil((activeEff.until - now) / BARS_PER_DAY))
    if (cDef?.verb === 'push') {
      const dir = (activeEff.direction ?? Math.sign(activeEff.rate)) >= 0 ? 1 : -1
      sparkPreview = { kind: 'push', direction: dir, label: `${dir > 0 ? '推涨' : '打压'} · 余${daysLeft}日` }
    } else if (cDef?.verb === 'guard') {
      const gp = activeEff.id === 'floor' ? q.open * 0.98 : position ? position.entry * 0.92 : q.open * 0.96
      sparkPreview = { kind: 'guard', guardPrice: gp, label: `${cDef.name} · 余${daysLeft}日` }
    }
  } else if (position && (position.stopUntil ?? 0) > now) {
    const daysLeft = Math.max(1, Math.ceil(((position.stopUntil ?? now) - now) / BARS_PER_DAY))
    sparkPreview = { kind: 'guard', guardPrice: position.entry * (position.side === 'long' ? 0.92 : 1.08), label: `止损线 · 余${daysLeft}日` }
  }

  return <section className="desk px-frame" aria-label="交易台">
    <div className="desk-title">
      <h2>{a.name}</h2><span>{a.code}</span><small>{a.sector}</small>
      {q.limitState && <b className={'desk-limit ' + q.limitState}>{q.limitState === 'up' ? '涨停' : '跌停'}</b>}
    </div>
    <div className={'desk-price ' + tone(pct)}><b>{quotePrice(q.price)}</b><span>{q.price > q.open ? '+' : ''}{(q.price - q.open).toFixed(2)}　{percent(pct)}</span></div>
    {(showMa5 || showFlow) && (
      <div className="desk-pro-indicators">
        {showMa5 && <span className="desk-ma5">5日均 {quotePrice(ma5)}</span>}
        {showFlow && <span className={'desk-flow ' + (flowBias > 0.004 ? 'up' : flowBias < -0.004 ? 'down' : 'flat')}>{flowLabel}</span>}
      </div>
    )}
    {a.category === 'cn' || a.category === 'global' ? <small>股息 {(dividendRate(g, a.id) * 100).toFixed(1)}%（半年结）</small> :
      a.coupon !== undefined ? <small>票息 {(a.coupon * 100).toFixed(1)}%（半年结）　{a.rating}</small> : a.down ? <small>月租 {yuan(a.rent!)}</small> : null}
    <SparklineSvg q={q} bars={completedBars(g, a.category)} category={a.category} preview={sparkPreview} cost={position?.entry} />
    <IntelStrip g={g} assetId={a.id} highlightSignalId={highlightSignalId} onOpenMail={onOpenMail} />
    <div className="holding">{position ? (
      <div className="holding-hero">
        <small>{position.side === 'long' ? '多' : '空'} · 成本 {yuan(position.entry)} · {percent(posRetPct)}</small>
        <b className={`holding-pnl-big ${tone(posPnl)} ${intensity}`}>
          {posPnl >= 0 ? '+' : '−'}{yuan(Math.round(Math.abs(posPnl)))}
        </b>
      </div>
    ) : home ? <span>贷款余额 {yuan(home.loan)}</span> : <small>暂无持仓</small>}</div>
    <div className="ticket px-inset" data-closed={!!closure}>
      {/* 休市时用一块状态牌替代整排灰掉的下单按钮；按钮仍在 DOM 里，只是视觉隐藏 */}
      {closure && (
        <div className="closed-plate" role="status">
          <PixelIcon name="moon" />
          <span className="closed-copy">
            <b>休市</b>
            <small>{closure.split(' · ')[1] ?? closure}</small>
          </span>
        </div>
      )}
      {a.down ? <div className="property-order">
      <button className="px-raised" disabled={!!closure || !!home} onClick={() => send({ type: 'mortgage', id: a.id })}>按揭首付 {Math.round(a.down * 100)}%</button>
      <button className="px-raised" disabled={!!closure || !!home} onClick={() => send({ type: 'buyHome', id: a.id })}>全款买入</button>
      <button className="px-raised" disabled={!!closure || !home} onClick={() => send({ type: 'sellHome', id: a.id })}>卖出结清</button></div> : <>
      <div className="size-picker"><label>仓位</label>{sizes.map(s => <button key={s} className="px-raised" aria-pressed={s === size} onClick={() => setSize(s)}>{s === 1 ? '全仓' : s * 100 + '%'}</button>)}</div>
      <small>
        预计 {Math.max(0, order.qty)} {['cn', 'global'].includes(a.category) ? '股' : '单位'} · {yuan(Math.max(0, order.cost))} · 手续费 {yuan(order.qty > 0 ? Math.round(order.fee) : 0)}
        {order.qty > 0 && order.impactRate > 0 ? `（含大单滑点 ${(order.impactRate * 100).toFixed(2)}%）` : ''}
        {order.capped ? ` · 上限 ${yuan(order.positionCap)}` : ''}
      </small>
      <div className="orders">{position ? <>{orderButton(position.side, '加仓')}<button className="px-raised" disabled={!!closure} onClick={() => send({ type: 'close', id: a.id })}>一键平仓</button></> :
        <>{orderButton('long', '买入做多')}{orderButton('short', '融券做空')}</>}</div></>}</div>
  </section>
}
