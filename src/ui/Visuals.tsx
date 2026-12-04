import { READY_ITEM_ART } from '../content/itemArt'
import { Totem } from './Totem'
import { statKeys, type FiveStats } from '../content/places'
import { tiers, verbMeta, type ItemId } from '../content/cards'
import { itemById } from '../sim/model'

export const statNames = { background: '背景', ability: '能力', wealth: '财力', charm: '魅力', vitality: '体力' }
export const rankNames = { red: '红', gold: '金', purple: '紫', blue: '蓝', normal: '普' }
export const statsText = (v: Partial<FiveStats>, multiplier = 1) => statKeys.filter(k => v[k]).map(k => statNames[k] + (v[k]! > 0 ? ' +' : ' ') + Math.round(v[k]! * multiplier)).join(' · ')

export function Radar({ stats }: { stats: FiveStats }) {
  const point = (i: number, radius: number) => {
    const angle = (i * 72 - 90) * Math.PI / 180
    return [100 + radius * Math.cos(angle), 79 + radius * Math.sin(angle)]
  }
  const outline = (r: number) => statKeys.map((_, i) => point(i, r).join(',')).join(' ')
  return <svg viewBox="0 0 200 158" className="radar" role="img" aria-label={'五维雷达 ' + statKeys.map(k => statNames[k] + stats[k]).join(' ')}>
    <text x="100" y="154" textAnchor="middle">0–100</text>
    {[.25, .5, .75, 1].map(r => <polygon key={r} points={outline(49 * r)} className="radar-grid" />)}
    {statKeys.map((k, i) => <line key={k} x1="100" y1="79" x2={point(i, 49)[0]} y2={point(i, 49)[1]} className="radar-grid" />)}
    <polygon className="radar-value" points={statKeys.map((k, i) => point(i, 49 * stats[k] / 100).join(',')).join(' ')} />
    {statKeys.map((k, i) => {
      const [x, y] = point(i, 69), [px, py] = point(i, 49 * stats[k] / 100)
      return <g key={k}><rect x={px - 1.5} y={py - 1.5} width="3" height="3" fill="#f9cf83" />
        <text x={x} y={y} textAnchor="middle">{statNames[k]} {stats[k]}</text></g>
    })}
  </svg>
}

const paths = {
  cn: 'M7 2h10v2H7zM6 5h12v2h3v9h-3v2H6v-2H3V7h3zM7 19h10v2h-4v2h-2v-2H7z M9 7v9h1V7zm5 0v9h1V7z',
  global: 'M8 2h8v2h4v3h2v10h-2v3h-4v2H8v-2H4v-3H2V7h2V4h4z M9 4H7v3H4v4h5v3h3v5h3v-5h3v-4h-5V7H9zm7 0v3h4V6h-2V4z',
  fi: 'M2 4h20v5h-2v5h2v5H2v-5h2V9H2z M6 7v2h9V7zm0 5v2h6v-2zm11-6v2h1V6zm0 5v2h1v-2zm0 5v1h1v-1z',
  comm: 'M7 4h10v3h2v4h3v7h-3v2H5v-2H2v-7h3V7h2z M7 9v3h10V9h-2v2H9V9z',
  collect: 'M2 3h20v18H2z M5 6v12h14V6z M6 17v-3h2v-3h3v2h2v-4h2v2h2v3h1v3z',
  moon: 'M8 2h5v2h-3v7h2v3h3v2h6v-2h2v4h-3v3H9v-2H5v-3H3V7h2V4h3z',
  play: 'M7 3v18h3v-2h3v-2h3v-2h3v-2h2v-2h-2V9h-3V7h-3V5h-3V3z',
  prev: 'M17 3v18h-3v-2h-3v-2H8v-2H5v-2H3v-2h2V9h3V7h3V5h3V3z',
  pause: 'M5 4h5v16H5zM14 4h5v16h-5z',
  next: 'M4 4v16l12-8zM17 4h3v16h-3z',
  music: 'M8 4h12v13h-2v2h-5v-5h5V8h-8v11H8v2H3v-5h5z',
  mute: 'M2 9h4l5-5v16l-5-5H2zM14 8h2v2h2V8h2v2h-2v3h2v2h-2v-2h-2v2h-2v-2h2v-3h-2z',
  gear: 'M9 2h6v3h3V4h2v2h-1v3h3v6h-3v3h1v2h-2v-1h-3v3H9v-3H6v1H4v-2h1v-3H2V9h3V6H4V4h2v1h3z M9 9v6h6V9z',
  close: 'M4 4h3v3h3v3h4V7h3V4h3v3h-3v3h-3v4h3v3h3v3h-3v-3h-3v-3h-4v3H7v3H4v-3h3v-3h3v-4H7V7H4z',
  diamond: 'M10 2h4v3h3v3h3v3h2v2h-2v3h-3v3h-3v3h-4v-3H7v-3H4v-3H2v-2h2V8h3V5h3z',
  intel: 'M3 3h18v15H10l-5 4v-4H3z M6 6v2h12V6zm0 4v2h8v-2z',
  arrow: 'M13 5h3v3h3v2h3v4h-3v2h-3v3h-3v-4h3v-2H2v-2h14V9h-3z',
  launch: 'M12 3h9v9h-3V8l-9 9-2-2 9-9h-4z M3 7h6v3H6v8h9v-3h3v6H3z',
  skyline: 'M2 21h20v1H2zM4 19V10h3v9zm5 0v-4h1v-3H9V9h2V6h1V2h1v4h1v3h2v3h-1v3h1v4zm9 0V7h2v12z',
  poker: 'M2 5h3v13h9v2H2zM6 3h14v14H6z M13 5l-4 5h3v3h2v-3h3z',
  action: 'M3 3h17v11h-8l-5 4v-4H3z M6 6v2h11V6zm0 4v1h7v-1z M15 16h5v-5h2v8h-3v3l-4-3h-3z',
  stroll: 'M3 8h18v12H3z M5 11v7h4v-7zm7 0v5h6v-5z M5 3h14l3 4H2z',
  mail: 'M9 2h2v4h2V2h2v4h3v2h-3v2h2v2h-2v2h3v2h-2v-2h-2v2h-2v-2H8v2H6v-2h2v-2H6v-2h2V8H5V6h4z M9 8v4h4V8z M14 13a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm0 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm4 4h2v2h2v2h-2v-2h-2z',
  profile: 'M3 2h18v20H3z M5 4v16h14V4z M9 6h6v6H9z M7 15h2v-2h6v2h2v3H7z',
  shield: 'M3 3h18v10h-2v3h-3v3h-2v2h-4v-2H8v-3H5v-3H3z M6 6v6h2v3h3v2h2v-2h3v-3h2V6z',
  // T024 18 个逛逛场所 24×24 像素图标
  teaTalk: 'M5 9h11v7a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3zM16 10h3v4h-3zM4 20h14v2H4zM8 4h2v3H8zM12 3h2v4h-2z',
  bundBoutique: 'M6 7h12v14H6zM9 4h6v3H9zM8 10h8v2H8zM10 14h4v4h-4z',
  jazzBar: 'M14 3h5v4h-3v10a3 3 0 1 1-2-2.8V5h-4v11a3 3 0 1 1-2-2.8V3z',
  coffee: 'M4 8h12v8a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3zM16 10h4v4h-4zM3 20h15v2H3zM9 3h2v3H9z',
  cfaNight: 'M3 5h18v12H3zM5 7v8h14V7zM7 12h3v2H7zM11 10h2v4h-2zM14 8h3v6h-3zM8 19h8v2H8z',
  privateBanquet: 'M6 4h12v5l-5 4v5h4v2H7v-2h4v-5L6 9zM9 6h6v2H9z',
  jinganMall: 'M3 8h18v13H3zM5 4h14v4H5zM6 11h3v3H6zM11 11h3v3h-3zM16 11h2v3h-2zM10 16h4v5h-4z',
  templeIncense: 'M11 2h2v3h4l2 3H5l2-3h4zM4 10h16v2H4zM6 12h12v9H6zM10 15h4v6h-4z',
  schoolHouseTour: 'M12 3l9 7h-2v10H5V10H3zM9 13h6v7H9z',
  villaTea: 'M4 10l8-6 8 6v10H4zM7 12h3v4H7zM14 12h3v4h-3zM10 17h4v3h-4z',
  alleyWonton: 'M3 11h18v3a7 7 0 0 1-7 6h-4a7 7 0 0 1-7-6zM6 6h2v4H6zM11 5h2v5h-2zM16 6h2v4h-2z',
  antiqueMarket: 'M9 3h6v3l2 3v9a3 3 0 0 1-3 3h-4a3 3 0 0 1-3-3V9l2-3zM10 11h4v5h-4z',
  techSalon: 'M7 7h10v10H7zM9 9v6h6V9zM10 3h4v3h-4zM10 18h4v3h-4zM3 10h3v4H3zM18 10h3v4h-3z',
  hackathon: 'M3 4h18v12H3zM5 6v8h14V6zM7 9l2 2-2 2v-1l1-1-1-1zm5 3h5v1h-5zM2 18h20v2H2z',
  geekShop: 'M4 12a8 8 0 0 1 16 0v7h-4v-6h2v-1a6 6 0 0 0-12 0v1h2v6H4z',
  training: 'M2 9h3v6H2zM5 7h3v10H5zM8 11h8v2H8zM16 7h3v10h-3zM19 9h3v6h-3z',
  tennisClub: 'M8 3a6 6 0 1 1 0 12 6 6 0 0 1 0-12zm0 2a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM13 13l7 7-2 2-7-7z',
  privateCuisine: 'M3 14h18v2H3zM5 12a7 7 0 0 1 14 0zM10 5h4v2h-4zM6 17h12v3H6z',
  shiliupuNight: 'M4 14h16v4H4zM6 10h12v4H6zM9 6h6v4H9zM2 19h20v2H2z',
  ifcSkyLounge: 'M5 4h14v5l-6 5v5h4v2H7v-2h4v-5L5 9z',
  jiuguangTea: 'M5 9h11v7a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3zM16 10h3v4h-3zM4 20h14v2H4z',
  juluGallery: 'M3 4h18v16H3zM5 6v12h14V6zM7 15l3-4 3 3 2-2 2 3z',
  chipNightTalk: 'M7 7h10v10H7zM9 9v6h6V9zM10 2h4v4h-4zM10 18h4v4h-4z',
  riverYacht: 'M4 15h16l-2 4H6zM9 7h4v8H9zM13 9l4 6h-4z',
  // T027 5 种动词像素图标 + 商K骰盅 / 蒙炸牌桌
  verb_see: 'M2 10h2V8h3V6h10v2h3v2h2v4h-2v2h-3v2H7v-2H4v-2H2z M6 10v4h3v2h6v-2h3v-4h-3V8H9v2z M10 10h4v4h-4z',
  verb_push: 'M11 2h2v2h2v2h2v2h-4v8h4v2h-2v2h-2v2h-2v-2H9v-2H7v-2h4V8H7V6h2V4h2z',
  verb_guard: 'M3 3h18v10h-2v3h-3v3h-2v2h-4v-2H8v-3H5v-3H3z M6 6v6h2v3h3v2h2v-2h3v-3h2V6z',
  verb_save: 'M7 2h10v2h3v3h2v10h-2v3h-3v2H7v-2H4v-3H2V7h2V4h3z M8 6v2H6v8h2v2h8v-2h2V8h-2V6z M9 9h6v6H9z',
  verb_boost: 'M13 2h4l-3 7h5l-9 13h-3l3-8H5z',
  diceCup: 'M6 4h12v3h1v10h-2v2H7v-2H5V7h1z M8 8v7h8V8z M3 19h18v2H3z M10 10h2v2h-2zm3 2h2v2h-2z',
  cardTable: 'M3 5h18v14H3z M5 7v10h14V7z M8 9h3v4H8zm5 2h3v4h-3z',
}
export type PixelIconName = keyof typeof paths
export function PixelIcon({ name }: { name: PixelIconName }) {
  return <svg className={'pixel-icon icon-' + name} viewBox="0 0 24 24" aria-hidden="true" shapeRendering="crispEdges"><path d={paths[name]} fill="currentColor" fillRule="evenodd" /></svg>
}

export function CardBack({ tier }: { tier: number }) {
  return <span className={'card-back tier-' + tier} aria-label={tiers[tier - 1] + '卡背'}><PixelIcon name="skyline" /></span>
}
export function CardFace({ id }: { id: ItemId }) {
  const c = itemById[id]
  const v = verbMeta[c.verb]
  return (
    <span className={'card-face tier-' + c.tier + ' verb-' + c.verb} title={c.desc}>
      <span className="card-head-row">
        <span className="card-seal">{tiers[c.tier - 1]}</span>
        <span className="card-verb" style={{ color: v.color }} title={v.hint}>
          <PixelIcon name={v.icon as PixelIconName} />
          <i>{v.label}</i>
        </span>
      </span>
      <span className="card-art">{READY_ITEM_ART.has(id) ? <img src={c.art} alt="" /> : <Totem id={id} />}</span>
      <b>{c.name}</b>
      <small className="card-effect-line">{c.effectLine}</small>
    </span>
  )
}
