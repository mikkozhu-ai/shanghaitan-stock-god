import { Totem } from './Totem'
import { statKeys, type FiveStats } from '../content/places'
import { tiers, type ItemId } from '../content/cards'
import { itemById } from '../sim/model'

export const statNames = { background: '背景', ability: '能力', wealth: '财力', charm: '魅力', vitality: '体力' }
export const rankNames = { red: '红', gold: '金', purple: '紫', blue: '蓝', normal: '普' }
export const statsText = (v: Partial<FiveStats>) => statKeys.filter(k => v[k]).map(k => statNames[k] + ' +' + v[k]).join(' · ')

export function Radar({ stats }: { stats: FiveStats }) {
  const point = (i: number, radius: number) => {
    const angle = (i * 72 - 90) * Math.PI / 180
    return [100 + radius * Math.cos(angle), 79 + radius * Math.sin(angle)]
  }
  const outline = (r: number) => statKeys.map((_, i) => point(i, r).join(',')).join(' ')
  return <svg viewBox="0 0 200 158" className="radar" role="img" aria-label={'五维雷达 ' + statKeys.map(k => statNames[k] + stats[k]).join(' ')}>
    <text x="100" y="154" textAnchor="middle">0–100</text>
    {[.25,.5,.75,1].map(r => <polygon key={r} points={outline(49*r)} className="radar-grid"/>)}
    {statKeys.map((k,i) => <line key={k} x1="100" y1="79" x2={point(i,49)[0]} y2={point(i,49)[1]} className="radar-grid"/>)}
    <polygon className="radar-value" points={statKeys.map((k,i) => point(i,49*stats[k]/100).join(',')).join(' ')}/>
    {statKeys.map((k,i) => { const [x,y] = point(i,69), [px,py] = point(i,49*stats[k]/100)
      return <g key={k}><rect x={px-1.5} y={py-1.5} width="3" height="3" fill="#f9cf83"/>
        <text x={x} y={y} textAnchor="middle">{statNames[k]} {stats[k]}</text></g> })}
  </svg>
}

const paths = {
  skyline: 'M2 21h20v1H2zM4 19V10h3v9zm5 0v-4h1v-3H9V9h2V6h1V2h1v4h1v3h2v3h-1v3h1v4zm9 0V7h2v12z',
  poker: 'M2 5h3v13h9v2H2zM6 3h14v14H6z M13 5l-4 5h3v3h2v-3h3z',
  action: 'M3 3h17v11h-8l-5 4v-4H3z M6 6v2h11V6zm0 4v1h7v-1z M15 16h5v-5h2v8h-3v3l-4-3h-3z',
  stroll: 'M3 8h18v12H3z M5 11v7h4v-7zm7 0v5h6v-5z M5 3h14l3 4H2z',
  mail: 'M2 5h20v15H2z M4 7l8 7 8-7h-3l-5 4-5-4zm0 10v1h16v-1l-4-4-1 1 3 3H6l3-3-1-1z',
  profile: 'M3 2h18v20H3z M5 4v16h14V4z M9 6h6v6H9z M7 15h2v-2h6v2h2v3H7z',
  shield: 'M3 3h18v10h-2v3h-3v3h-2v2h-4v-2H8v-3H5v-3H3z M6 6v6h2v3h3v2h2v-2h3v-3h2V6z',
}
export function PixelIcon({ name }: { name: keyof typeof paths }) {
  return <svg className="pixel-icon" viewBox="0 0 24 24" aria-hidden="true" shapeRendering="crispEdges"><path d={paths[name]} fill="currentColor" fillRule="evenodd"/></svg>
}

const shortNames: Partial<Record<ItemId,string>> = {
  radar:'资金雷达',borrow:'免息融券',eye:'标的天眼',clo:'固收排雷',double:'双倍免息',put:'看跌保护',ignite:'点火文',
  snipe:'做空研报',artDiscount:'淘货券',discount:'折价扫货',floor:'护盘锁底',down:'首付直降',reverse:'反手令',coupon:'固收包销',letter:'私信函',
  cycle:'周期天眼',triple:'三倍免息',shield:'熔断护盾',rally:'连板点火',dividend:'私募分红',takeover:'联合举牌',half:'半价捡漏',rewind:'倒流悔单',
  fortune:'天命密诏',familyCheque:'家族支票',blockDesk:'资本密局',shortList:'做空清单',policyMemo:'降息密件',authenticSeal:'朵云鉴印',
  creditLine:'承销保函',earningsCall:'业绩前瞻',auctionHome:'法拍急售',oilDesk:'供给急电',privateDeposit:'协定存单',waferOrder:'晶圆订单',
  cardExhibit:'孤品借展',distressedDebt:'困境抄底',cloAudit:'贷款穿透',channelCheck:'渠道纪要',freightBook:'港口订舱',fabSchedule:'光刻排产',trialReadout:'临床揭盲'
}
export function CardFace({ id }: { id: ItemId }) {
  const c = itemById[id]
  return <span className={'card-face tier-' + c.tier}><small>{tiers[c.tier-1]}</small>
    <Totem id={id}/><b>{shortNames[id] ?? c.name}</b></span>
}
