import { swapCost } from '../sim/stats'
import { tiers } from '../content/cards'
import { origins } from '../content/origins'
import { itemById, type Game } from '../sim/model'
import { calendarAt } from '../sim/calendar'
import { evaluateHand } from '../sim/poker'
import { netWorth } from '../sim/trading'
import { titleFor, type Command } from '../sim/state'
import { Dialog } from './Dialog'
import { yuan, avatarPath, percent } from './format'

export function PokerTable({ g, send }: { g: Game; send: (c: Command) => void }) {
  const t = g.table!
  const rank = evaluateHand(t.hand)
  return <Dialog title="扎金花抽卡"><div className="poker-felt"><div className="poker-meta"><span>三张牌桌</span><b>{rank.name}</b></div>
    <div className="hand">{t.hand.map((c, i) => {
      const rankText = ({11:'J',12:'Q',13:'K',14:'A'} as Record<number,string>)[c.rank] ?? c.rank
      return <button key={i} className={'playing-card ' + ('♥♦'.includes(c.suit) ? 'red-suit' : '')} aria-label={'换掉' + c.suit + rankText}
        disabled={!!t.offers.length || !t.swaps || (!t.freeSwaps && !g.swapFuel && g.cash < swapCost(g))} onClick={() => send({ type: 'swap', index: i })}><strong>{rankText}</strong><span>{c.suit}</span></button>
    })}</div>
    {!t.offers.length && <><div className="swap-terms"><span>点牌换牌</span><small className="pill">¥{t.freeSwaps || g.swapFuel ? 0 : swapCost(g)} / 次</small><small className="pill">剩 {t.swaps} 次</small></div><button className="gold" onClick={() => send({ type: 'reveal' })}>定牌选奖</button></>}
    </div>{!!t.offers.length && <><h3>选一张收入物品栏</h3><div className="reward-grid">{t.offers.map((id,index) => {
      const c = itemById[id]
      return <button key={id} onClick={() => send({ type: 'collect', index })}><small>{tiers[c.tier - 1]} · {c.scope === 'target' ? '定向' : '全局'}</small>
        <strong>{c.name}</strong><span>{c.desc}</span></button>
    })}</div></>}</Dialog>
}
export function Ending({ g, home }: { g: Game; home: () => void }) {
  const worth = netWorth(g)
  return <main className="ending"><section className="edition"><div className="edition-date"><time>{calendarAt(g.week,g.tick,g.closed)}</time></div>
    <h1>上海滩股神</h1><div className="edition-lead"><img src={avatarPath(g.person.avatar)} alt="" /><div><small>本期人物 · {g.person.name}</small><h2>{titleFor(g)}</h2>
      <p>{origins[g.person.origin].name}出身，累计结算 {g.bills.length} 个月，{g.person.age} 岁收官。</p></div></div>
    <dl>{Object.entries({ 开盘身价: yuan(g.startingWorth), 收官净资产: yuan(worth), 累计回报: percent((worth / g.startingWorth - 1) * 100),
      累计固收净息: yuan(g.bills.reduce((s,b) => s + b.coupon,0)) }).map(([k,v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    <button className="gold" onClick={home}>返回开屏</button></section></main>
}
