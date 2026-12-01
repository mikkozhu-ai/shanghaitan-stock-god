
import { assetById, assets, categories } from '../data/assets'
import { eraFor, eraIndex } from '../data/eras'
import { deskLocations, deskNotes } from '../data/newsTemplates'
import type { AssetId, Bulletin, Catalyst, Direction, Game, Outlook, Quote } from '../types/game'
import { sequence } from './rng'
import { macroAt, timelineDate } from './macro'

export const round = (amount: number) => Math.round(amount * 100) / 100
export const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))
export const directionOf = (change: number): Direction => change > 0 ? 'bullish' : change < 0 ? 'bearish' : 'neutral'
const between = (rng: ReturnType<typeof sequence>) => rng.next() * 2 - 1

function assetMap<T>(make: (asset: typeof assets[number]) => T) {
  return Object.fromEntries(assets.map(asset => [asset.id, make(asset)])) as Record<AssetId, T>
}

export const initialMarket = () => assetMap<Quote>(asset => ({
  price: asset.initial, close: asset.initial, tickChange: 0, history: [asset.initial],
}))


export function prepareOutlook(week: number, rng: ReturnType<typeof sequence>): Outlook {
  return {
    mood: eraFor(week).mood + between(rng) * .031,
    signals: assetMap(() => between(rng)),
    auctionDraw: rng.next(),
  }
}

function safePrice(previous: number, pct: number) {
  return Math.max(.01, round(previous * (1 + pct)))
}

export const auctionSeason = (week: number) => week % 10 === 3 ? '春拍' : week % 10 === 8 ? '秋拍' : null
export function auctionCatalyst(week: number, outlook: Outlook, boost: number) {
  const season = auctionSeason(week)
  const winChance = (season ? .69 : .10) + boost
  if (outlook.auctionDraw < winChance) return (season ? .064 : .020) + boost * .16
  return season ? -.028 : boost * .06
}

const assetGroups = categories.filter(category => category.id !== 'property').map(category => assets.filter(asset => asset.category === category.id))
const times = ['09:30', '10:15', '11:30', '13:45', '15:00']

export function liveMarket(game: Game) {
  const rng = sequence(game.rng)
  const day = game.dayOfWeek + 1
  const phase = eraIndex(game.week)
  const source = deskLocations[phase]
  const index = game.week - 1
  const group = day > 1 ? assetGroups[day - 2] : undefined
  const asset = group?.[index % group.length]
  const auctionMove = auctionCatalyst(game.week, game.outlook, game.auctionBoost)
  const season = auctionSeason(game.week)
  const signal = asset ? game.outlook.signals[asset.id] * asset.volatility : game.outlook.mood
  const impulse = asset?.category === 'collectibles' ? signal * .58 + auctionMove * .42 : signal * .58
  const direction = directionOf(Math.abs(impulse) > (asset?.volatility ?? .01) * .12 ? impulse : 0)
  const kind = !asset ? '宏观' : direction === 'bullish' ? '利好' : direction === 'bearish' ? '利空' : '传闻'
  const date = timelineDate(game.week)
  const cycle = game.macroScript?.length ? macroAt(game.macroScript, date.monthIndex) : undefined
  const upcoming = game.macroScript?.find(item => item.startMonth > date.monthIndex)
  const horizon = upcoming ? upcoming.startMonth - date.monthIndex : Infinity
  const title = asset
    ? season && asset.category === 'collectibles'
      ? `朵云轩${season} · ${asset.name}${auctionMove > 0 ? '拍卖成交超出预期' : '竞价低于预展预期'} · ${source}电讯`
      : `${asset.name} · ${source}${deskNotes[asset.category][index % 10]}`
    : horizon <= 2 ? `周期前兆 · 资金风向正在转向「${upcoming!.name}」` : cycle ? `宏观观察 · ${cycle.name}阶段，关注${cycle.leaders.join('、')}的资金变化` : '陆家嘴晨会 · 市场等待新的宏观线索'
  const bulletin: Bulletin = {
    id: `${game.week}-${day}`, week: game.week, dayOfWeek: day, time: times[day - 1],
    category: asset?.category ?? 'macro', kind, title, direction, assetId: asset?.id,
  }
  const market = assetMap<Quote>(definition => {
    const quote = game.market[definition.id]
    const noise = between(rng) * definition.volatility * (definition.category === 'collectibles' ? .045 : .12)
    const macro = asset ? 0 : impulse * definition.beta * .045
    const direct = asset?.id === definition.id ? impulse * .13 : 0
    const price = safePrice(quote.price, noise + macro + direct)
    return { ...quote, price, tickChange: price - quote.price }
  })
  const catalyst: Catalyst[] = asset && direction !== 'neutral' ? [{ assetId: asset.id, pct: impulse * .34 }] : []
  return {
    market, rng: rng.state, dayOfWeek: day,
    catalysts: [...game.catalysts, ...catalyst],
    news: [bulletin, ...game.news].slice(0, 60),
  }
}

export function expectedMove(id: AssetId, week: number, outlook: Outlook) {
  const asset = assetById[id]
  return asset.drift[eraIndex(week)] + outlook.mood * asset.beta + outlook.signals[id] * asset.volatility
}

export function closeMarket(game: Game, previousMarket: Game['market']) {
  const rng = sequence(game.rng)
  const auction = auctionCatalyst(game.week, game.outlook, game.auctionBoost)
  const market = assetMap<Quote>(asset => {
    const current = game.market[asset.id]
    const anchor = asset.drift.reduce((price, drift, index) => {
      const weeks = clamp(game.week - index * 10 - 1, 0, 10)
      return price * (1 + drift) ** weeks
    }, asset.initial)
    const reversion = clamp(Math.log(anchor / current.close) * .033, -.075, .075)
    const circuit = asset.category === 'bonds' ? asset.id === 'cn10y' ? .004 : .001
      : asset.category === 'collectibles' ? .25 : .46
    const catalyst = game.catalysts.reduce((total, item) => total + (item.assetId === asset.id ? item.pct : 0), 0)
    const intraday = (current.price / current.close - 1) * .38
    const auctionMove = asset.category === 'collectibles' ? auction : 0
    const noise = between(rng) * asset.volatility * .11
    const date = timelineDate(game.week)
    const regime = game.macroScript?.length ? macroAt(game.macroScript, date.monthIndex) : undefined
    const profile = asset.profile.toLowerCase()
    const leaderBoost = regime?.leaders.some(label => profile.includes(label.toLowerCase()) ||
      (label === '科技股' && asset.region === 'global_stock') || (label === '国债' && asset.category === 'bonds') ||
      (label === '藏品' && asset.category === 'collectibles') || (label === '消费股' && asset.id === 'maoyun')) ? .035 : 0
    const move = expectedMove(asset.id, game.week, game.outlook) + (regime?.mood ?? 0) * asset.beta + leaderBoost + (regime?.shock ?? 0) * asset.beta * .25 + intraday + catalyst + auctionMove + reversion + noise
    const price = safePrice(current.close, clamp(move, -circuit, circuit))
    return { price, close: price, tickChange: price - previousMarket[asset.id].price, history: [...current.history, price].slice(-20) }
  })
  return { market, rng: rng.state }
}
