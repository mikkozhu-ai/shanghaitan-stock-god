import { useState } from 'react'
import { stocks } from '../data/stocks'
import { lotteryOdds, lotteryOpen, SUBSCRIPTION_DAYS, TICKET_LIMIT, TICKET_PRICE } from '../engine/gameReducer'
import { borrowingLimit, interestRate, marketValue } from '../engine/trading'
import type { Game, StockId } from '../types/game'
import { Field, Icon, Modal, money, signed, tone, type Dispatch } from './ui'

export function PortfolioTab({ game, dispatch, onTrade }: { game: Game; dispatch: Dispatch; onTrade: (id: StockId) => void }) {
  const [amount, setAmount] = useState('')
  const [tickets, setTickets] = useState('1')
  const [confirm, setConfirm] = useState(false)
  const [mode, setMode] = useState<'borrow' | 'repay'>('borrow')
  const max = mode === 'borrow' ? borrowingLimit(game) : Math.min(game.cash, game.debt)
  const held = stocks.filter(stock => game.positions[stock.id])
  const open = lotteryOpen(game.day)
  const remaining = TICKET_LIMIT - game.tickets
  const next = SUBSCRIPTION_DAYS.find(day => day > game.day)
  const number = Number(amount)
  const ticketCount = Number(tickets)
  return <>
    <div className="section-title"><div><h1>持仓与资产</h1><small>西康路交割账簿</small></div></div>
    <div className="panel overview"><div><small>持仓市值</small><strong>{money(marketValue(game))}</strong></div><div><small>已实现盈亏</small><strong className={tone(game.realized)}>{signed(game.realized)}</strong></div></div>
    {held.length ? <>
      <div className="panel holdings">
        {held.map(stock => {
          const position = game.positions[stock.id]!
          const price = game.stocks[stock.id].price
          const pnl = position.shares * price - position.basis
          return <button className="holding" key={stock.id} onClick={() => onTrade(stock.id)}>
            <span><b>{stock.name}</b><small>{position.shares} 股 · 成本 {money(position.basis / position.shares)}</small></span>
            <span><b className={tone(pnl)}>{signed(pnl)}</b><small>现价 {money(price)}</small></span><Icon name="right" size={14} />
          </button>
        })}
      </div>
      <button className="outline full compact" onClick={() => setConfirm(true)}>一键清仓</button>
    </> : <p className="empty">账上还没有股票。去行情页挑一只，10 股就能开张。</p>}
    <section className="panel feature">
      <div className="feature-title"><Icon name="ticket" /><h2>股票认购证专柜</h2><span className="badge">{open ? '今日开放' : '柜台休息'}</span></div>
      {open ? <>
        <p>每张 ¥300 · 已买 {game.tickets}/10 张 · 中签率 {Math.round(lotteryOdds(game) * 100)}%</p>
        <div className="inline-form"><Field label="申购张数" value={tickets} onChange={setTickets} max={remaining} /><button className="gold" disabled={!Number.isInteger(ticketCount) || ticketCount <= 0 || ticketCount > remaining || ticketCount * TICKET_PRICE > game.cash} onClick={() => { dispatch({type:'subscribe', amount:ticketCount}); setTickets('1') }}>买认购证</button></div>
        <small>次日自动摇号，每张中签兑付 ¥1,200–¥2,200。</small>
      </> : <p>{next ? `第 ${next} 日开柜 · 每张 ¥300` : '本局四期认购均已结束。'}</p>}
    </section>
    <section className="panel feature">
      <div className="feature-title"><Icon name="case" /><h2>场外配资钱庄</h2><span className="badge">日息 {(interestRate(game) * 100).toFixed(1)}%</span></div>
      <p>尚可借入 {money(borrowingLimit(game))} · 未还 {money(game.debt)}</p>
      <div className="segmented"><button aria-pressed={mode === 'borrow'} onClick={() => {setMode('borrow'); setAmount('')}}>借入</button><button aria-pressed={mode === 'repay'} onClick={() => {setMode('repay'); setAmount('')}}>归还</button></div>
      <div className="inline-form"><Field label="金额（元）" value={amount} onChange={setAmount} max={max} currency /><button className="outline" disabled={!max} onClick={() => setAmount(String(max))}>最大</button><button className="gold" disabled={number <= 0 || number > max || !Number.isFinite(number) || Math.round(number * 100) / 100 !== number} onClick={() => {dispatch({type: mode, amount:number}); setAmount('')}}>{mode === 'borrow' ? '确认借入' : '确认归还'}</button></div>
      <small>收盘计息。净资产低于或等于负债的 25% 时预警，归零强平。</small>
    </section>
    {confirm && <Modal title="确认清仓" onClose={() => setConfirm(false)}><h2>卖出全部股票？</h2><p>按当前报价卖出各只股票，分别扣除手续费。</p><button className="gold full" onClick={() => {dispatch({type:'liquidate'}); setConfirm(false)}}>确认清仓</button></Modal>}
  </>
}
