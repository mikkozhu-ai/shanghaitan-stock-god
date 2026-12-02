import { useState } from 'react'
import { assets, categories, type Asset, type Category } from '../content/assets'
import { origins } from '../content/origins'
import { active, MAX_CARDS, type Game, type Leverage, type Side } from '../sim/model'
import { maxEnergy } from '../sim/stats'
import { sizes, netWorth, profit, type Size } from '../sim/trading'
import { projectBill } from '../sim/billing'
import { calendarAt, BARS_PER_DAY } from '../sim/calendar'
import type { Command } from '../sim/state'
import { avatarPath, change, percent, tone, yuan, quotePrice } from './format'
import { SparklineSvg } from './SparklineSvg'
import { PixelIcon, CardFace } from './Visuals'

export type Panel = 'action' | 'stroll' | 'mail' | 'profile' | 'positions' | 'retire' | 'inventory' | ''
export type Send = (cmd: Command) => void
type Panels = (p: Panel) => void
export function TopBar({ g, speed, setSpeed, paused, pause, send, open, music, sound }: {
  g: Game; speed: number; setSpeed: (v: number) => void; paused: boolean; pause: () => void; send: Send; open: Panels; music: boolean; sound: () => void
}) {
  return <header className="topbar"><div className="brand"><PixelIcon name="skyline"/><h1>上海滩股神</h1></div>
    <div className="session"><time>{calendarAt(g.week,g.tick,g.closed)}</time>{g.closed && <b>收盘</b>}</div>
    <div className="clock"><button onClick={pause} aria-label={paused ? '播放' : '暂停'}>{paused ? '▶' : 'Ⅱ'}</button>
      {[1,2,4].map(v => <button key={v} aria-pressed={speed === v} onClick={() => setSpeed(v)}>{v}x</button>)}
      <button onClick={() => send({type:'nextDay'})}>下日</button><button onClick={() => send({type:'month'})}>月底</button></div>
    <span className="metric">现金<b>{yuan(g.cash)}</b></span><button className="metric worth" onClick={() => open('positions')}>净资产<b>{yuan(netWorth(g))}</b></button>
    <button onClick={sound} aria-pressed={music} title="背景音乐">BGM {music ? '♪' : '×'}</button><button onClick={() => open('retire')}>退休</button>
  </header>
}
function heat(pct: number) {
  const strength = Math.min(1, Math.sqrt(Math.abs(pct)/3))
  const base = [29,39,32], target = pct >= 0 ? [150,49,37] : [22,104,72]
  return 'rgb(' + base.map((v,i) => Math.round(v + (target[i]-v)*strength)).join(',') + ')'
}
export function RightMarketGrid({ g, asset, select }: { g: Game; asset: Asset; select: (a: Asset) => void }) {
  const list = assets.filter(a => a.category === asset.category)
  return <section className="market frame" aria-label="全景热力矩阵"><nav className="tabs" aria-label="市场">
    {(Object.keys(categories) as Category[]).map(cat => <button key={cat} aria-pressed={cat === asset.category}
      onClick={() => select(assets.find(a => a.category === cat)!)}>{categories[cat]}</button>)}</nav>
    <div className={'quotes' + (list.length === 4 ? ' four' : '')}>{list.map(a => {
      const q = g.quotes[a.id], pct = change(q), side = g.positions[a.id]?.side
      const warn = q.defaultLoss && (q.insight.includes('减记') || g.contacts.b01)
      return <button className="quote" style={{ backgroundColor:heat(pct) }} key={a.id} aria-pressed={a.id === asset.id} onClick={() => select(a)}>
        <strong>{a.name}</strong><span className="badges">{side || g.homes[a.id] ? <i>{side === 'short' ? '空' : '多'}</i> : null}
          {/看涨|领涨/.test(q.insight) ? <i title="看涨">↑</i> : /看跌|承压/.test(q.insight) ? <i title="看跌">↓</i> : null}
          {(active(g,'shield',a.id) || active(g,'put',a.id)) && <PixelIcon name="shield"/>}
          {a.rating && <i>{a.rating}</i>}{!!warn && <i className="warn" title="违约预警">!</i>}</span>
        <b className="heat-pct">{percent(pct)}</b><span className="tile-price">{quotePrice(q.price)}</span>
      </button>
    })}</div></section>
}
export function LeftTradingDesk({ g, a, send, open }: { g: Game; a: Asset; send: Send; open: Panels }) {
  const [size,setSize] = useState<Size>(.25), [lev,setLev] = useState<Leverage>(1), [side,setSide] = useState<Side>('long')
  const q = g.quotes[a.id], pct = change(q), p = g.positions[a.id], h = g.homes[a.id]
  return <section className="desk frame"><header className="section-label">策略交易台<button onClick={() => open('inventory')} disabled={!g.inventory.length}>用卡</button></header>
    <div className="desk-title"><h2>{a.name}</h2><small>{a.sector}</small></div>
    <div className={'desk-price '+tone(pct)}><b>{quotePrice(q.price)}</b><span>{percent(pct)}</span></div>
    {a.coupon ? <small>年化票息 {(a.coupon*100).toFixed(2)}%　{a.rating}</small> : a.down ? <small>月租 {yuan(a.rent!)}</small> : null}
    <SparklineSvg q={q} bars={g.tick % BARS_PER_DAY + Number(g.closed)}/>
    {q.insight && <div className="intel">◈ {q.insight}</div>}
    <div className="holding">{p ? <><span>{p.side === 'long' ? '多' : '空'} · 成本 {yuan(p.entry)} · {(p.qty*p.entry/p.margin).toFixed(1)}x<br/>
      浮盈亏 <b className={tone(profit(p,q.price))}>{yuan(profit(p,q.price))}</b></span><button onClick={() => send({type:'close',id:a.id})}>一键平仓</button></> :
      h ? <span>持有 · 贷款余额 {yuan(h.loan)}</span> : <small>空仓</small>}</div>
    {a.down ? <div className="property-order"><button className="gold" disabled={!!h} onClick={() => send({type:'mortgage',id:a.id})}>按揭首付 {Math.round(a.down*100)}%</button>
      <button disabled={!!h} onClick={() => send({type:'buyHome',id:a.id})}>全款买入</button><button disabled={!h} onClick={() => send({type:'sellHome',id:a.id})}>卖出结清</button></div> :
      <><div className="selector"><label>杠杆</label>{([1,2,3] as const).map(v => <button key={v} aria-pressed={lev===v} onClick={() => setLev(v)}>{v}x</button>)}</div>
        <div className="selector"><label>仓位</label>{sizes.map(s => <button key={s} aria-pressed={size===s} onClick={() => setSize(s)}>{s===1?'全仓':s*100+'%'}</button>)}</div>
        <div className="orders">{(['long','short'] as const).map(v => <button key={v} className={v} aria-pressed={v===side} onClick={() => setSide(v)}>{v==='long'?'做多':'做空'}</button>)}
          <button className="gold" disabled={!!p && p.side!==side} onClick={() => send({type:'trade',id:a.id,side,lev,size})}>确认下单</button></div></>}
  </section>
}
export function BottomLordDock({ g, send, open, card }: { g: Game; send: Send; open: Panels; card: (slot:number) => void }) {
  const unread = g.inbox.filter(m => !m.read).length
  return <footer className="dock frame"><button className="lord" onClick={() => open('profile')}><img src={avatarPath(g.person.avatar)} alt="主角档案"/>
    <span><strong>{g.person.name} <small>{g.person.age}岁</small></strong><small>{origins[g.person.origin].name} · 声望 {g.reputation}</small>
      <span className="energy" aria-label={'精力 '+g.energy+'/'+maxEnergy(g)} title={'精力 '+g.energy+'/'+maxEnergy(g)}>
        {Array.from({length:maxEnergy(g)},(_,i) => <i key={i} data-lit={i<g.energy}/>)}</span><small>月净 {yuan(projectBill(g).net)}</small></span></button>
    <nav className="actions" aria-label="主公行动">{([['poker','牌局'],['action','行动'],['stroll','逛逛'],['mail','邮箱'],['profile','人物']] as const).map(([id,label]) =>
      <button key={id} onClick={() => id==='poker'?send({type:'deal'}):open(id)}><PixelIcon name={id}/><b>{label}</b>
        {id==='mail' && unread>0 && <sup className="unread">{unread}</sup>}{id==='poker' && <sup title="免费换牌燃料">{g.swapFuel + g.nextFreeSwaps}</sup>}</button>)}</nav>
    <section className="slots" aria-label="行动卡物品栏">{Array.from({length:MAX_CARDS},(_,i) => g.inventory[i] ?
      <button key={i} className="slot" onClick={() => card(i)}><CardFace id={g.inventory[i]}/></button> :
      <div className="slot vacant" key={i} aria-label="空卡槽"><i>♢</i></div>)}</section></footer>
}
