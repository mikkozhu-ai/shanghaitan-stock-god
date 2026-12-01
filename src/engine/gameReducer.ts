
import { assetById, assets } from '../data/assets'
import { contactById } from '../data/contacts'
import { endings } from '../data/endings'
import { TICKS_PER_WEEK, TOTAL_WEEKS } from '../data/eras'
import { eventById, events } from '../data/events'
import type { AchievementId, Action, ContactId, Game, Intel, Outcome, Result } from '../types/game'
import { auctionSeason, closeMarket, directionOf, expectedMove, initialMarket, liveMarket, prepareOutlook, round } from './market'
import { sequence } from './rng'
import { INITIAL_CASH, contribution, emptyContributions, equity, holdingValue, interestRate, marginWarning, settleFinancing, trade } from './trading'

export const EVENT_WEEKS = [5, 11, 17, 23, 29, 35]
export const resolveEnding = (net: number) => net <= 0 ? endings[5] : endings.find(ending => net >= ending.floor)!

export function newGame(seed: number, id = `2008-${seed >>> 0}`): Game {
  const rng = sequence(seed)
  const eventDeck = events.map(event => event.id)
  for (let i = eventDeck.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1))
    const picked = eventDeck[j]
    eventDeck[j] = eventDeck[i]
    eventDeck[i] = picked
  }
  const outlook = prepareOutlook(1, rng)
  const nextOutlook = prepareOutlook(2, rng)
  return {
    id, rng: rng.state, intelRng: (seed ^ 0xab319104) >>> 0, week: 1, dayOfWeek: 0,
    cash: INITIAL_CASH, debt: 0, market: initialMarket(), positions: {},
    outlook, nextOutlook, catalysts: [], auctionBoost: 0, nextAuctionBoost: 0, news: [], reports: [],
    points: 3, contacts: { laolu: 1, lin: 1, zhang: 1, shen: 1 }, intel: [], reputation: 0,
    eventDeck, event: null, trades: 0, realized: emptyContributions(), coupons: 0, interest: 0,
    usedLeverage: false, equityHistory: [INITIAL_CASH], achievements: [], result: null,
  }
}

function collect(game: Game): Game {
  const unlocked = new Set<AchievementId>(game.achievements)
  const held = assets.filter(asset => Boolean(game.positions[asset.id]))
  if (new Set(held.map(asset => asset.category)).size === 4) unlocked.add('diversified')
  if (game.coupons >= 500) unlocked.add('coupons')
  if (held.filter(asset => asset.category === 'collectibles').length === 4) unlocked.add('collector')
  if (Object.values(game.contacts).every(level => level === 5)) unlocked.add('social')
  const net = equity(game)
  if (net >= 1_000_000) unlocked.add('million')
  if (game.result && !game.usedLeverage && net >= 140_000) unlocked.add('debtfree')
  if (game.result?.ending === 'legend') unlocked.add('legend')
  return { ...game, achievements: [...unlocked] }
}

function settleWeek(game: Game, previousMarket: Game['market']): Outcome {
  const closed = { ...game, ...closeMarket(game, previousMarket) }
  const coupons = round(assets.reduce((sum, { id, yield: rate }) =>
    sum + (rate ? round(holdingValue(closed, id) * rate / 52) : 0), 0))
  const interest = round(game.debt * interestRate(game))
  const balance = round(game.cash + coupons - interest)
  const settled = {
    ...closed, cash: Math.max(0, balance), debt: round(game.debt + Math.max(0, -balance)),
    coupons: round(game.coupons + coupons), interest: round(game.interest + interest),
  }
  const net = equity(settled)
  const report = { week: game.week, equity: net, change: round(net - game.equityHistory.at(-1)!), coupons, interest }
  const after = { ...settled, reports: [report, ...game.reports], equityHistory: [...game.equityHistory, net] }
  if (net <= 0 || game.week === TOTAL_WEEKS) {
    const result: Result = {
      id: game.id, week: game.week, ending: resolveEnding(net).id, equity: net,
      trades: game.trades, equityHistory: after.equityHistory, contributions: contribution(after),
      coupons: after.coupons, interest: after.interest,
    }
    const liquidation = net <= 0 ? { positions: {}, cash: 0, debt: Math.max(0, -net) } : {}
    return { game: { ...after, ...liquidation, result }, sound: net <= 0 ? 'alarm' : 'bell' }
  }

  const rng = sequence(after.rng)
  const week = game.week + 1
  const nextOutlook = prepareOutlook(Math.min(week + 1, TOTAL_WEEKS), rng)
  const event = EVENT_WEEKS.includes(game.week)
    ? game.eventDeck.find(id => (eventById.get(id)?.availableFrom ?? Infinity) <= week) ?? null
    : null
  return {
    game: {
      ...after, rng: rng.state, week, dayOfWeek: 0, points: 3, outlook: game.nextOutlook, nextOutlook,
      catalysts: [], auctionBoost: game.nextAuctionBoost, nextAuctionBoost: 0,
      event, eventDeck: event ? game.eventDeck.filter(id => id !== event) : game.eventDeck,
    },
    sound: marginWarning(after) && !marginWarning(game) ? 'alarm' : 'bell',
  }
}

function advance(game: Game, skip: boolean): Outcome {
  let intraday = { ...game, ...liveMarket(game) }
  if (skip) {
    while (intraday.dayOfWeek < TICKS_PER_WEEK) intraday = { ...intraday, ...liveMarket(intraday) }
  }
  return intraday.dayOfWeek === TICKS_PER_WEEK ? settleWeek(intraday, game.market) : { game: intraday }
}

const overseasAndMacro = assets.filter(asset => asset.region === 'global_stock' || asset.category === 'commodities')
const domestic = assets.filter(asset => asset.region === 'cn_stock')
const collections = assets.filter(asset => asset.category === 'collectibles')
const forecastGroups = [
  { label: '股市', assets: assets.filter(asset => asset.category === 'stocks') },
  { label: '国债', assets: assets.filter(asset => asset.category === 'bonds') },
  { label: '大宗/币', assets: assets.filter(asset => asset.category === 'commodities') },
]
const nextWeek = (game: Game) => Math.min(game.week + 1, TOTAL_WEEKS)

function visit(game: Game, contact: ContactId): Outcome {
  if (game.points <= 0) return { game, message: '本周行动点已用完' }
  const level = Math.min(5, game.contacts[contact] + 1)
  const rng = sequence(game.intelRng)
  const week = nextWeek(game)
  const move = (id: typeof assets[number]['id']) => expectedMove(id, week, game.nextOutlook)
  const note: Intel = { id: game.reputation + 1, contact, week, text: '' }
  let nextAuctionBoost = game.nextAuctionBoost

  if (contact === 'laolu') {
    const ranked = forecastGroups.map(group => ({
      label: group.label, move: group.assets.reduce((sum, asset) => sum + move(asset.id), 0) / group.assets.length,
    })).sort((a, b) => b.move - a.move)
    note.text = `${ranked[0].label}相对占优，下周强弱暂看 ${ranked.map(group => group.label).join(' ＞ ')}。${level >= 3 ? '你的融资周息已调整至 1.4%。' : ''}`
  } else if (contact === 'lin') {
    const ranked = [...overseasAndMacro].sort((a, b) => Math.abs(move(b.id)) - Math.abs(move(a.id)))
    const asset = ranked[Math.floor(rng.next() * 3)]
    const confidence = .85 + (level - 2) / 30
    const positive = (move(asset.id) > 0) === (rng.next() < confidence)
    note.assetId = asset.id
    note.direction = directionOf(positive ? 1 : -1)
    note.badge = positive ? '🔥研报看多' : '⚠️研报预警'
    note.text = `${asset.name}下周${positive ? '偏强，留意资金进场' : '偏弱，留意估值回调'}。研报可信度 ${Math.round(confidence * 100)}%。`
  } else if (contact === 'zhang') {
    const asset = domestic[Math.floor(rng.next() * domestic.length)]
    const bullish = game.nextOutlook.signals[asset.id] > 0
    note.assetId = asset.id
    note.badge = bullish ? '主力吸筹' : '主力派发'
    note.direction = directionOf(bullish ? 1 : -1)
    note.text = `${asset.name}预期出现${note.badge}，可结合下周订单与业绩披露观察。`
  } else {
    const asset = collections[Math.floor(rng.next() * collections.length)]
    const preview = auctionSeason(week)
    nextAuctionBoost = Math.max(nextAuctionBoost, .07 + level * .02)
    note.assetId = asset.id
    note.badge = preview ? `${preview}预展` : '鉴藏笔记'
    note.direction = 'bullish'
    note.text = `${asset.name}的来源与品相记录齐备。下周${preview ?? '场外委托'}的利好概率及估值预期上调。`
  }

  return {
    game: {
      ...game, intelRng: rng.state, nextAuctionBoost, points: game.points - 1,
      contacts: { ...game.contacts, [contact]: level }, intel: [note, ...game.intel].slice(0, 120),
      reputation: game.reputation + 1,
    },
    message: `已收录${contactById[contact].name}的情报`,
  }
}

function choose(game: Game, index: number): Outcome {
  const choice = game.event ? eventById.get(game.event)?.choices[index] : undefined
  if (!choice) return { game }
  const cash = round(game.cash + (choice.cash ?? 0))
  if (cash < 0) return { game, message: '可用现金不足' }
  const catalysts = choice.catalyst ? [...game.catalysts, choice.catalyst] : game.catalysts
  return {
    game: { ...game, cash, catalysts, reputation: game.reputation + (choice.reputation ?? 0), event: null },
    message: choice.detail, sound: 'paper',
  }
}

function act(game: Game, action: Action): Outcome {
  if (game.result) return { game }
  if (action.type === 'choose') return choose(game, action.choice)
  if (game.event) return { game }
  switch (action.type) {
    case 'trade': return trade(game, action.assetId, action.side, action.lots)
    case 'borrow':
    case 'repay': return settleFinancing(game, action.type, action.amount)
    case 'visit': return visit(game, action.contact)
    case 'TICK_LIVE':
    case 'SETTLE_WEEK': return advance(game, action.type === 'SETTLE_WEEK')
  }
}

export function reduceGame(game: Game, action: Action): Outcome {
  const outcome = act(game, action)
  return outcome.game === game ? outcome : { ...outcome, game: collect(outcome.game) }
}

export function activeIntel(game: Game, assetId: keyof typeof assetById) {
  return game.intel.find(note => note.assetId === assetId && note.week >= game.week)
}
