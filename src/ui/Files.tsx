import { cards, tiers } from '../content/cards'
import { events, traits } from '../content/events'
import { origins } from '../content/origins'
import { regimes } from '../content/macro'
import type { Asset } from '../content/assets'
import { itemById, assetById, type Game } from '../sim/model'
import { periodAt, stamp } from '../sim/macro'
import { evaluateHand } from '../sim/poker'
import { profit, netWorth } from '../sim/trading'
import { titleFor, type Command } from '../sim/state'
import { Dialog } from './Dialog'
import { yuan, avatarPath, percent } from './format'
import type { Panel } from './Workspace'

export function PokerTable({ g, send }: { g: Game; send: (c: Command) => void }) {
  const t = g.table!
  const rank = evaluateHand(t.hand)
  return <Dialog title="扎金花抽卡"><div className="poker-felt"><div className="poker-meta"><span>三张牌桌</span><b>{rank.name}</b></div>
    <div className="hand">{t.hand.map((c, i) => {
      const rankText = ({11:'J',12:'Q',13:'K',14:'A'} as Record<number,string>)[c.rank] ?? c.rank
      return <button key={i} className={'playing-card ' + ('♥♦'.includes(c.suit) ? 'red-suit' : '')} aria-label={'换掉' + c.suit + rankText}
        disabled={!!t.offers.length || !t.swaps || g.cash < 200} onClick={() => send({ type: 'swap', index: i })}><strong>{rankText}</strong><span>{c.suit}</span></button>
    })}</div>
    {!t.offers.length && <><p>点选单张换牌 · 每次 ¥200 · 剩余 {t.swaps} 次</p><button className="gold" onClick={() => send({ type: 'reveal' })}>定牌选奖</button></>}
    </div>{!!t.offers.length && <><h3>选一张收入物品栏</h3><div className="reward-grid">{t.offers.map((id,index) => {
      const c = itemById[id]
      return <button key={id} onClick={() => send({ type: 'collect', index })}><small>{tiers[c.tier - 1]} · {c.scope === 'target' ? '定向' : '全局'}</small>
        <strong>{c.name}</strong><span>{c.desc}</span></button>
    })}</div></>}</Dialog>
}
const labels = { news: '7×24 快讯', ledger: '月度账本', positions: '持仓总览', profile: '人物档案', inventory: '行动卡物品栏', event: '意外事件' }
export function Files({ g, a, panel, open, send, crt, toggleCrt, home }: {
  g: Game; a: Asset; panel: Exclude<Panel,''>; open: (p: Panel) => void; send: (c: Command) => void; crt: boolean; toggleCrt: () => void; home: () => void
}) {
  const [eventTitle, eventStory] = panel === 'event' ? g.notice.split('｜') : []
  const event = panel === 'event' && events.find(e => e.title === eventTitle)
  return <Dialog title={labels[panel]} drawer={panel !== 'event'} close={() => open('')}>
    {panel === 'news' && <div className="records">{[...g.news].reverse().map((n,i) => <article key={i}><small>{stamp(n.week)}</small><p>{n.text}</p></article>)}</div>}
    {panel === 'ledger' && <div className="records">{!g.bills.length && <p>首张账单将于本月 W4 收盘后入账。</p>}
      {[...g.bills].reverse().map(b => <details key={b.month}><summary>{stamp(b.month * 4).split(' ·')[0]} <b>{yuan(b.net)}</b></summary>
        <dl>{Object.entries({ 工资: b.salary, 顾问收入: b.extra, 固收净息: b.coupon, 租金收入: b.rent, 生活费: -b.living,
          基础房租: -b.housing, 归还房贷本金: -b.principal, 房贷利息: b.principal - b.mortgage, 融资融券息: -b.interest }).map(([k,v]) => <div key={k}><dt>{k}</dt><dd>{yuan(v)}</dd></div>)}</dl></details>)}</div>}
    {panel === 'positions' && <div className="records"><article><span>账户净资产</span><strong>{yuan(netWorth(g))}</strong></article>
      {Object.entries(g.positions).map(([id,p]) => <article key={id}><b>{assetById[id].name} · {p.side === 'long' ? '多单' : '空单'}</b>
        <p>{p.qty} 单位 · 均价 {yuan(p.entry)} · 浮盈 {yuan(profit(p,g.quotes[id].price))}</p><button onClick={() => send({ type:'close',id })}>一键平仓</button></article>)}
      {Object.entries(g.homes).map(([id,h]) => <article key={id}><b>{assetById[id].name}</b><p>估值 {yuan(g.quotes[id].price)} · 剩余按揭 {yuan(h.loan)}</p>
        <button onClick={() => send({ type:'sellHome',id })}>卖出结清</button></article>)}
      {!Object.keys(g.positions).length && !Object.keys(g.homes).length && <p>当前空仓。</p>}</div>}
    {panel === 'inventory' && <div className="records"><p>定向卡施用于「{a.name}」。点选卡片即可使用。</p>{g.inventory.map((id,i) => <button className="item-detail" key={i}
      onClick={() => { send({ type:'item', id:a.id, slot:i }); open('') }}><small>{tiers[itemById[id].tier - 1]} · {itemById[id].scope === 'target' ? '定向' : '全局'}</small>
      <strong>{itemById[id].name}</strong><span>{itemById[id].desc}</span></button>)}
      {!g.inventory.length && <p>物品栏为空。扎金花定牌后可从三张行动卡中选择一张。</p>}
      {!!Object.keys(g.perks).length && <h3>待兑现权益</h3>}{Object.entries(g.perks).map(([id,v]) => <p key={id}>{cards.find(c => c.id === id)?.name} · {v === 'global' ? '全局' : assetById[v].name}</p>)}</div>}
    {panel === 'profile' && <><div className="character"><img src={avatarPath(g.person.avatar)} alt="主角肖像" /><div><h2>{g.person.name}</h2><p>{g.person.age} 岁 · {origins[g.person.origin].name}</p>
      <p>精力 {g.energy}/12 · 本月剩余牌局 {g.hands}</p></div></div><h3>{regimes[periodAt(g.script,g.week).regime].name}</h3>
      <div className="records">{g.traits.length ? g.traits.map(t => <p key={t}>{traits[t].name} · {traits[t].desc}</p>) : <p>休整进修和都市事件可获得永久特质。</p>}</div>
      <div className="profile-nav"><button onClick={() => open('ledger')}>月度账本</button><button onClick={() => open('positions')}>持仓总览</button>
        <button aria-pressed={crt} onClick={toggleCrt}>CRT 扫描线 {crt ? '开' : '关'}</button><button onClick={home}>返回开屏</button></div></>}
    {panel === 'event' && <div className="event-story"><small>{stamp(g.week)}</small><h3>{eventTitle}</h3>
      {event && <img className="event-scene" src={event.scene} alt="" />}
      <p>{eventStory}</p><button className="gold" onClick={() => open('')}>收起纪事</button></div>}
  </Dialog>
}
export function Ending({ g, home }: { g: Game; home: () => void }) {
  const worth = netWorth(g)
  return <main className="ending"><section className="edition"><div className="edition-date">浦江金融特刊 <time>2025 年 12 月 · 收官</time></div>
    <h1>上海滩股神</h1><div className="edition-lead"><img src={avatarPath(g.person.avatar)} alt="" /><div><small>本期人物 · {g.person.name}</small><h2>{titleFor(g)}</h2>
      <p>{origins[g.person.origin].name}出身，历经 824 周行情，{g.person.age} 岁收官。</p></div></div>
    <dl>{Object.entries({ 开盘身价: yuan(g.startingWorth), 收官净资产: yuan(worth), 累计回报: percent((worth / g.startingWorth - 1) * 100),
      累计固收净息: yuan(g.bills.reduce((s,b) => s + b.coupon,0)) }).map(([k,v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    <button className="gold" onClick={home}>返回开屏</button></section></main>
}
