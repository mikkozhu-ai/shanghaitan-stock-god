import { useState, type CSSProperties } from 'react'
import { assets, categories, type Asset, type Category } from '../content/assets'
import { origins } from '../content/origins'
import { active, MAX_CARDS, type Game, type Leverage, type Side } from '../sim/model'
import { maxEnergy } from '../sim/stats'
import { sizes, netWorth, profit, type Size } from '../sim/trading'
import { projectBill } from '../sim/billing'
import { calendarAt, BARS_PER_DAY } from '../sim/calendar'
import type { Command } from '../sim/state'
import { avatarPath, change, percent, tone, yuan, quotePrice } from './format'
import { SparklineSvg, PriceTrace } from './SparklineSvg'
import { PixelIcon, CardFace } from './Visuals'

export type Panel = 'action' | 'stroll' | 'mail' | 'profile' | 'positions' | 'retire' | 'inventory' | ''
export type Send = (cmd: Command) => void
type Panels = (p: Panel) => void
const dayBars = (g: Game) => g.tick % BARS_PER_DAY + Number(g.closed)

export function TopBar({ g, speed, setSpeed, paused, stopped = paused, pause, send, open, music, sound }: {
  g: Game; speed: number; setSpeed: (v: number) => void; paused: boolean; stopped?: boolean
  pause: () => void; send: Send; open: Panels; music: boolean; sound: () => void
}) {
  return <header className="topbar">
    <div className="brand"><PixelIcon name="skyline"/><h1>上海滩股神</h1></div>
    <div className="session" data-closed={g.closed}><time>{calendarAt(g.week,g.tick,g.closed)}</time>
      {g.closed && <b>收盘</b>}
      <i key={[g.week,g.tick,g.closed,speed,stopped].join('-')} className="clock-progress" aria-hidden="true"
        style={{animationDuration: (1/speed)+'s', animationPlayState: stopped ? 'paused' : 'running'}}/>
    </div>
    <div className="clock"><div className="segment"><button onClick={pause} aria-pressed={paused} aria-label={paused ? '播放' : '暂停'}>{paused ? '▶' : 'Ⅱ'}</button>
      {[1,2,4].map(v => <button key={v} aria-pressed={!paused && speed===v} onClick={() => setSpeed(v)}>{v}x</button>)}</div>
      <button onClick={() => send({type:'nextDay'})}>下日</button><button onClick={() => send({type:'month'})}>月底</button></div>
    <span className="stat"><PixelIcon name="cash"/><span>现金<b>{yuan(g.cash)}</b></span></span>
    <button className="stat worth" onClick={() => open('positions')}><PixelIcon name="worth"/><span>净资产<b>{yuan(netWorth(g))}</b></span></button>
    <button className="sound" onClick={sound} aria-label="BGM 背景音乐" aria-pressed={music} title={music?'静音':'播放背景音乐'}><PixelIcon name={music?'sound':'mute'}/></button>
    <button onClick={() => open('retire')}>退休</button>
  </header>
}

export function RightMarketGrid({ g, asset, select }: { g: Game; asset: Asset; select: (a: Asset) => void }) {
  const list = assets.filter(a => a.category === asset.category)
  return <section className="market frame" aria-label="全景热力矩阵"><nav className="tabs" aria-label="市场">
    {(Object.keys(categories) as Category[]).map(cat => <button key={cat} aria-pressed={cat===asset.category}
      onClick={() => select(assets.find(a => a.category===cat)!)}>{categories[cat]}</button>)}</nav>
    <div className={'quotes' + (list.length===4 ? ' four' : '')}>{list.map(a => {
      const q = g.quotes[a.id], pct = change(q), side = g.positions[a.id]?.side
      const warn = q.defaultLoss && (q.insight.includes('减记') || g.contacts.b01)
      const heat = {'--strength': Math.min(32, 7+Math.sqrt(Math.abs(pct))*12)+'%'} as CSSProperties
      return <button className="quote" data-tone={tone(pct)} style={heat} key={a.id} aria-pressed={a.id===asset.id} onClick={() => select(a)}>
        <span className="quote-head"><strong>{a.name}</strong><span className="badges">
          {(side || g.homes[a.id]) && <i>{side==='short'?'空':'多'}</i>}
          {/看涨|领涨/.test(q.insight) ? <i aria-label="看涨">↑</i> : /看跌|承压/.test(q.insight) ? <i aria-label="看跌">↓</i> : null}
          {(active(g,'shield',a.id) || active(g,'put',a.id)) && <PixelIcon name="shield"/>}
          {a.rating && <i title={a.rating}>{a.rating==='Equity'?'EQ':a.rating}</i>}{!!warn && <i className="warn" title="违约预警">!</i>}</span></span>
        <span className="quote-values"><span className="tile-price" title={quotePrice(q.price)}>
          {q.price>=10000 ? <><span className="full-price">{quotePrice(q.price)}</span>
            <span className="compact-price">{yuan(q.price).replace(/\.00(?=[万亿])/, '')}</span></> : quotePrice(q.price)}</span><b className={'pct '+tone(pct)}>{percent(pct)}</b></span>
        <PriceTrace q={q} bars={dayBars(g)} mini/>
      </button>
    })}</div></section>
}

export function LeftTradingDesk({ g, a, send, open }: { g: Game; a: Asset; send: Send; open: Panels }) {
  const [size,setSize] = useState<Size>(.25), [lev,setLev] = useState<Leverage>(1), [side,setSide] = useState<Side>('long')
  const q = g.quotes[a.id], pct = change(q), p = g.positions[a.id], h = g.homes[a.id]
  return <section className="desk frame"><header className="section-label"><strong>策略交易台</strong>
    <button onClick={() => open('inventory')} disabled={!g.inventory.length}>用卡</button></header>
    <div className="desk-title"><h2>{a.name}</h2><span className="pill">{a.sector}</span>
      {a.coupon ? <small className="pill">票息 {(a.coupon*100).toFixed(2)}%</small> :
        a.down ? <small className="pill">月租 {yuan(a.rent!)}</small> : null}</div>
    <div className="desk-price"><b>{quotePrice(q.price)}</b><span className={'pct '+tone(pct)}>{percent(pct)}</span></div>
    <SparklineSvg q={q} bars={dayBars(g)}/>
    {q.insight && <div className="intel">◈ {q.insight}</div>}
    <div className="holding">{p ? <><span className="pill">{p.side==='long'?'多':'空'} {(p.qty*p.entry/p.margin).toFixed(1)}x</span><span>成本 {yuan(p.entry)}</span>
      <span>浮盈亏 <b className={tone(profit(p,q.price))}>{yuan(profit(p,q.price))}</b></span>
      <button aria-label="一键平仓" onClick={() => send({type:'close',id:a.id})}>平仓</button></> :
      h ? <><span className="pill">持有</span>贷款余额 {yuan(h.loan)}</> : <small>当前空仓</small>}</div>
    {a.down ? <div className="property-order"><button className="gold" disabled={!!h} onClick={() => send({type:'mortgage',id:a.id})}>按揭首付 {Math.round(a.down*100)}%</button>
      <button disabled={!!h} onClick={() => send({type:'buyHome',id:a.id})}>全款买入</button><button disabled={!h} onClick={() => send({type:'sellHome',id:a.id})}>卖出结清</button></div> :
      <><div className="selector"><label>杠杆</label><div className="segment">{([1,2,3] as const).map(v => <button key={v} aria-pressed={lev===v} onClick={() => setLev(v)}>{v}x</button>)}</div></div>
        <div className="selector"><label>仓位</label><div className="segment">{sizes.map(s => <button key={s} aria-pressed={size===s} onClick={() => setSize(s)}>{s===1?'全仓':s*100+'%'}</button>)}</div></div>
        <div className="orders">{(['long','short'] as const).map(v => <button key={v} className={v} aria-pressed={v===side} onClick={() => setSide(v)}>{v==='long'?'做多':'做空'}</button>)}
          <button className="gold" disabled={!!p && p.side!==side} onClick={() => send({type:'trade',id:a.id,side,lev,size})}>确认下单</button></div></>}
  </section>
}

export function BottomLordDock({ g, send, open, card }: { g: Game; send: Send; open: Panels; card: (slot:number) => void }) {
  const unread = g.inbox.filter(m => !m.read).length, capacity = maxEnergy(g)
  return <footer className="dock"><div className="hud-lord"><button className="lord" onClick={() => open('profile')}>
    <img src={avatarPath(g.person.avatar)} alt="主角档案"/><span className="lord-info"><strong><span>{g.person.name}</span> <span>· {origins[g.person.origin].name}</span></strong>
      <small>{g.person.age}岁 · 声望 {g.reputation}</small>
      <span className="stam-pips" aria-label={'精力 '+g.energy+'/'+capacity} title={'精力 '+g.energy+'/'+capacity}>
        {Array.from({length:capacity},(_,i) => <i key={i} data-lit={i<g.energy}/>)}</span><small>月净 <b>{yuan(projectBill(g).net)}</b></small></span></button>
    <nav className="actions" aria-label="主公行动">{([['poker','牌局'],['action','行动'],['stroll','逛逛'],['mail','邮箱'],['profile','人物']] as const).map(([id,label]) =>
      <button key={id} className={'act-'+id} onClick={() => id==='poker'?send({type:'deal'}):open(id)}>
        <span className="icon-well"><PixelIcon name={id}/></span><b>{label}</b>
        {id==='mail' && unread>0 && <sup className="unread" aria-label={unread+' 封未读'}>{unread}</sup>}
        {id==='profile' && <sup title="已结识人数">{Object.keys(g.contacts).length}</sup>}
        {id==='poker' && <><sup title="免费换牌燃料">{g.swapFuel+g.nextFreeSwaps}</sup>
          <span className="hand-dots" aria-label={'本月剩余 '+g.hands+' 手'}>{Array.from({length:g.hands},(_,i)=><i key={i}/>)}</span></>}</button>)}</nav></div>
    <section className="slots" aria-label="行动卡物品栏">{Array.from({length:MAX_CARDS},(_,i) => g.inventory[i] ?
      <button key={i} className="slot" onClick={() => card(i)}><CardFace id={g.inventory[i]}/></button> :
      <div className="slot vacant" key={i} aria-label="空卡槽"><i aria-hidden="true">♢</i></div>)}</section></footer>
}
