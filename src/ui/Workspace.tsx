import { useEffect, useState } from 'react'
import { assets, categories, type Asset, type Category } from '../content/assets'
import { origins } from '../content/origins'
import { tiers } from '../content/cards'
import { itemById, type Game, type Leverage, MAX_ENERGY } from '../sim/model'
import type { Command } from '../sim/state'
import { sizes, netWorth, profit, type Size } from '../sim/trading'
import { projectBill } from '../sim/billing'
import { stamp } from '../sim/macro'
import { avatarPath, change, money, percent, tone, yuan } from './format'
import { SparklineSvg } from './SparklineSvg'

export type Panel = 'news' | 'ledger' | 'positions' | 'profile' | 'inventory' | 'event' | ''
type Send = (cmd: Command) => void
type Panels = (p: Panel) => void
export function TopBar({ g, speed, setSpeed, paused, pause, send, open, music, sound }: {
  g: Game; speed: number; setSpeed: () => void; paused: boolean; pause: () => void; send: Send; open: Panels; music: boolean; sound: () => void
}) {
  return <header className="topbar"><h1>上海滩股神</h1><time>{stamp(g.week)}</time>
    <button className="metric" onClick={() => open('positions')}>净资产 <b>{yuan(netWorth(g))}</b></button>
    <span className="metric">现金 <b>{yuan(g.cash)}</b></span><button className="metric" onClick={() => open('ledger')}>月净 <b>{yuan(projectBill(g).net)}</b></button>
    <div className="clock"><button aria-label={paused ? '继续行情' : '暂停行情'} onClick={pause}>{paused ? '▶' : 'Ⅱ'}</button>
      <button aria-label="切换速度" onClick={setSpeed}>{speed}x</button><button onClick={() => send({ type: 'month' })}>下月 »</button></div>
    <button onClick={sound} aria-pressed={music} title="背景音乐">♫ {music ? '开' : '静'}</button><button onClick={() => open('profile')}>档案</button>
  </header>
}
function NewsWire({ g, open }: { g: Game; open: Panels }) {
  const [offset, setOffset] = useState(0)
  const count = Math.min(4, g.news.length)
  useEffect(() => {
    setOffset(0)
    if (count < 2) return
    const timer = window.setInterval(() => setOffset(n => (n + 1) % count), 4500)
    return () => window.clearInterval(timer)
  }, [count, g.news.length])
  const index = g.news.length - 1 - offset
  return <button className="wire" onClick={() => open('news')}><b><i/>7×24 快讯</b>
    <span key={index}>{g.news[index]?.text}</span><em>↗</em></button>
}
export function RightMarketGrid({ g, asset, select, open }: { g: Game; asset: Asset; select: (a: Asset) => void; open: Panels }) {
  const list = assets.filter(a => a.category === asset.category)
  return <section className="market frame" aria-label="全景动态盘面"><nav className="tabs" aria-label="市场">{(Object.keys(categories) as Category[]).map(cat =>
    <button key={cat} aria-pressed={cat === asset.category} onClick={() => select(assets.find(a => a.category === cat)!)}>{categories[cat]} <small>{cat === 'comm' ? '04' : '12'}</small></button>)}</nav>
    <NewsWire g={g} open={open} />
    <div className={'quotes ' + (list.length === 4 ? 'four' : '')}>{list.map(a => {
      const q = g.quotes[a.id], pct = change(q), own = g.positions[a.id]?.side
      return <button className="quote" key={a.id} aria-pressed={a.id === asset.id} onClick={() => select(a)}>
        <div className="quote-top"><small>{a.code}</small><span>{own === 'short' ? '空' : own || g.homes[a.id] ? '持' : ''}{q.insight && <em> ◈</em>}</span></div>
        <strong>{a.name}</strong><small className="sector">{a.sector}</small>
        <div className={'q-price ' + tone(pct)}><b>{money(q.price)}</b><span>{percent(pct)}</span></div>
        <SparklineSvg data={q.history} label={a.name + '走势'} color={'var(--' + tone(pct) + ')'} />
      </button>
    })}</div></section>
}
export function LeftTradingDesk({ g, a, size, setSize, lev, setLev, send, open }: {
  g: Game; a: Asset; size: Size; setSize: (v: Size) => void; lev: Leverage; setLev: (v: Leverage) => void; send: Send; open: Panels
}) {
  const q = g.quotes[a.id], pct = change(q), p = g.positions[a.id], h = g.homes[a.id]
  const cashOnly = a.category === 'alt', leverage = cashOnly ? 1 : lev
  return <section className="desk frame"><header className="desk-label"><b>策略交易台</b><small>{a.code}</small></header>
    <div className="desk-title"><h2>{a.name}</h2><small>{categories[a.category]}</small></div>
    <div className={'desk-price ' + tone(pct)}><b>{yuan(q.price)}</b><span>{percent(pct)}</span></div>
    <SparklineSvg detailed data={q.history} color={'var(--' + tone(pct) + ')'} label="分时走势" basis={p?.entry} />
    <div className="asset-info">{a.coupon ? '票息 ' + percent(a.coupon * 100).replace('+','') + ' · ' + a.rating :
      a.down ? '首付 ' + (a.down * 100).toFixed() + '% · 月租 ' + yuan(a.rent!) : a.sector}
      {q.insight && <b className="intel"> ◈ {q.insight}</b>}</div>
    <button className="holding" onClick={() => open('positions')}>{p ? (p.side === 'long' ? '多单 ' : '空单 ') + p.qty + ' · 均价 ' + money(p.entry) + ' · 浮盈 ' + yuan(profit(p,q.price)) :
      h ? '自有房产 · 待还 ' + yuan(h.loan) : '当前空仓'} <span>↗</span></button>
    {!a.down && <><div className="selector"><label>仓位</label>{sizes.map(s => <button aria-pressed={size === s} key={s} onClick={() => setSize(s)}>{s === 1 ? '全仓' : s * 100 + '%'}</button>)}</div>
      <div className="selector"><label>杠杆</label>{([1, 2, 3] as const).map(l => <button key={l} disabled={cashOnly && l > 1} aria-pressed={leverage === l} onClick={() => setLev(l)}>{l}x</button>)}</div></>}
    {a.down && <div className="home-info">二十年等额本金 · 月息 0.3%<br/>全款估值 {yuan(q.price)}</div>}
    <div className="orders">{a.down ? <><button className="buy" disabled={!!h} onClick={() => send({ type: 'mortgage', id: a.id })}>按揭首付</button>
      <button disabled={!!h} onClick={() => send({ type: 'buyHome', id: a.id })}>全款买入</button></> :
      <><button className="buy" onClick={() => send({ type: 'trade', side: 'long', id: a.id, lev: leverage, size })}>做多买入</button>
        <button className="sell" disabled={cashOnly} onClick={() => send({ type: 'trade', side: 'short', id: a.id, lev: leverage, size })}>融券做空</button></>}</div>
    <div className="orders"><button disabled={!h && !p} onClick={() => send({ type: h ? 'sellHome' : 'close', id: a.id })}>{a.down ? '卖出结清' : '一键平仓'}</button>
      <button onClick={() => open('inventory')}>使用行动卡</button></div>
  </section>
}
export function BottomLordDock({ g, a, send, open, event }: { g: Game; a: Asset; send: Send; open: Panels; event: () => void }) {
  return <footer className="dock frame"><button className="lord" onClick={() => open('profile')}><img src={avatarPath(g.person.avatar)} alt="主角" /><div>
    <strong>{g.person.name} <small>{g.person.age}岁 · {origins[g.person.origin].name}</small></strong>
    <label>精力 {g.energy}/{MAX_ENERGY}</label><meter min="0" max={MAX_ENERGY} value={g.energy} /><small>月净 {yuan(projectBill(g).net)}</small></div></button>
    <div className="actions"><button onClick={() => send({ type: 'deal' })}><i>♠</i>扎金花抽卡</button><button onClick={event}><i>✦</i>意外事件</button>
      <button onClick={() => send({ type: 'research', category: a.category })}><i>⌖</i>外出调研</button><button onClick={() => send({ type: 'rest' })}><i>▤</i>休整进修</button></div>
    <section className="inventory"><button className="inv-label" onClick={() => open('inventory')}>行动卡物品栏 <small>{g.inventory.length} / 8　↗</small></button>
      <div className="slots">{Array.from({ length: 8 }, (_, i) => {
        const card = itemById[g.inventory[i]]
        return card ? <button className="slot filled" key={i} title={card.name + ' · ' + card.desc} aria-label={'使用' + card.name} onClick={() => send({ type: 'item', slot: i, id: a.id })}>
          <small>{tiers[card.tier - 1]}</small><b>{card.name}</b></button> : <span className="slot empty" key={i} aria-hidden="true">·</span>
      })}</div></section></footer>
}
