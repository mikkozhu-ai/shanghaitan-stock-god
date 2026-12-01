
import { assetById, assets } from '../data/assets'
import { contactById } from '../data/contacts'
import { endings } from '../data/endings'
import { TICKS_PER_WEEK, TOTAL_WEEKS } from '../data/eras'
import { eventById, events } from '../data/events'
import type { AchievementId, Action, ContactId, Game, Intel, Outcome, Result } from '../types/game'
import { auctionSeason, clamp, closeMarket, directionOf, expectedMove, initialMarket, liveMarket, prepareOutlook, round } from './market'
import { sequence } from './rng'
import { INITIAL_CASH, contribution, emptyContributions, equity, holdingValue, interestRate, marginWarning, settleFinancing, trade } from './trading'
import { generateMacro, macroAt, timelineDate } from './macro'
import { deal, drawActionCards, replaceCard } from './poker'
import type { OriginId } from '../types/game'
import { properties } from '../data/properties'

export const EVENT_WEEKS = Array.from({ length: 24 }, (_, i) => 8 + i * 35).filter(week => week <= TOTAL_WEEKS)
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
    playerName: '陈默', age: 24, origin: 'coder', avatar: 'avatar_coder.jpg', macroScript: generateMacro(seed),
    pokerChances: 1, hand: [], handExchanges: 0, selectedCard: -1, actionCards: [], properties: [], propertyPrices: Object.fromEntries(properties.map(item=>[item.id,item.price])) as Game['propertyPrices'], monthlyReports: [],
  }
}

export function createV3Game(seed: number, profile: { playerName: string; age: number; origin: OriginId; avatar: string }, id?: string): Game {
  const game = newGame(seed, id)
  const starting = { heir: 800_000, coder: 150_000, broker: 120_000, host: 80_000 }[profile.origin]
  const initial = { ...game, ...profile, cash: starting, equityHistory: [starting], pokerChances: 1,
    properties: profile.origin === 'heir' ? [{ id: 'SHP02' as const, loan: 0, basis: 0, value: 4_800_000 }] : [] }
  initial.equityHistory = [starting + (profile.origin === 'heir' ? 4_800_000 : 0)]
  return initial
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
  const date = timelineDate(game.week)
  const monthEnd = date.weekOfMonth === 4
  const coupons = monthEnd ? round(assets.reduce((sum, { id, yield: rate }) =>
    sum + (rate ? round(holdingValue(closed, id) * rate / 12) : 0), 0)) : 0
  const interest = monthEnd ? round(game.debt * interestRate(game)) : 0
  const balance = round(game.cash + coupons - interest)
  const settled = {
    ...closed, cash: Math.max(0, balance), debt: round(game.debt + Math.max(0, -balance)),
    coupons: round(game.coupons + coupons), interest: round(game.interest + interest),
  }
  let monthly = settled
  if (monthEnd) {
    const income = game.origin === 'coder' ? 26000 : game.origin === 'broker' ? 18000 + (date.month === 12 ? Math.round(150000 * game.outlook.auctionDraw) : 0) : game.origin === 'host' ? 8000 + Math.round(game.outlook.auctionDraw * 24000) : 0
    const baseExpense = game.origin === 'heir' ? 18000 : game.origin === 'coder' ? 9000 : game.origin === 'broker' ? 8000 : 9500
    const rentRelief = (game.properties??[]).length && game.origin !== 'heir' ? Math.min(4500, baseExpense) : 0
    const expense = Math.max(0, baseExpense - rentRelief)
    const propertyIncome = (game.properties ?? []).reduce((total, item) => total + (item.id === 'SHP01' ? 4200 : item.id === 'SHP02' ? 17500 : 54000), 0)
    const loanRate = .004
    const regime = game.macroScript?.length ? macroAt(game.macroScript, date.monthIndex) : undefined
    const homeMove = clamp((regime?.mood ?? 0) * .18 + (regime?.leaders.includes('房产') ? .006 : -.001) + (regime?.shock ?? 0) * .06, -.035, .035)
    const propertyPrices = Object.fromEntries(properties.map(item=>[item.id,round((game.propertyPrices?.[item.id] ?? item.price)*(1+homeMove))])) as Game['propertyPrices']
    const homes = (game.properties ?? []).map(item => {
      const payment = item.id === 'SHP01' ? 4800 : item.id === 'SHP02' ? 19000 : 52000
      const interestDue = item.loan > 0 ? item.loan * loanRate : 0
      const principalDue = item.loan > 0 ? Math.min(item.loan, Math.max(0, payment - interestDue)) : 0
      return { ...item, loan: round(Math.max(0, item.loan - principalDue)), value: propertyPrices?.[item.id] ?? round(item.value * (1 + homeMove)) }
    })
    const mortgage = homes.reduce((total, item, index) => {
      const loan = game.properties?.[index]?.loan ?? 0
      const payment = item.id === 'SHP01' ? 4800 : item.id === 'SHP02' ? 19000 : 52000
      return total + (loan > 0 ? loan * loanRate + Math.min(loan, Math.max(0, payment - loan * loanRate)) : 0)
    }, 0)
    const monthlyNet = income + propertyIncome - expense - mortgage
    const pokerChances = Math.min(3, (game.pokerChances ?? 0) + 1)
    const age = (game.age ?? 24) + (date.month === 1 ? 1 : 0)
    const cashAfterBills = round(monthly.cash + monthlyNet)
    monthly = { ...monthly, properties: homes, propertyPrices, cash: Math.max(0, cashAfterBills), debt: round(monthly.debt + Math.max(0, -cashAfterBills)), pokerChances, age,
      monthlyReports: [...(game.monthlyReports ?? []), { month: date.monthIndex, income: income + propertyIncome, expenses: expense + mortgage, net: monthlyNet }].slice(-240) }
  }
  const net = equity(monthly)
  const report = { week: game.week, equity: net, change: round(net - game.equityHistory.at(-1)!), coupons, interest }
  const after = { ...monthly, reports: [report, ...game.reports], equityHistory: [...game.equityHistory, net] }
  if (net <= 0 || game.week === TOTAL_WEEKS) {
    const result: Result = {
      id: game.id, week: game.week, ending: resolveEnding(net).id, equity: net,
      trades: game.trades, equityHistory: after.equityHistory, contributions: contribution(after),
      coupons: after.coupons, interest: after.interest,
      playerName:game.playerName,age:game.age,origin:game.origin,avatar:game.avatar,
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
    note.text = `${ranked[0].label}相对占优，下周强弱暂看 ${ranked.map(group => group.label).join(' ＞ ')}。${level >= 3 ? '你的融资月息已调整至 1.4%。' : ''}`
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
  if (action.type === 'START_NEW_GAME') return { game: createV3Game(action.seed, action) }
  if (action.type === 'BUY_PROPERTY') {
    const definition = properties.find(item=>item.id===action.property)!
    if ((game.properties??[]).some(item=>item.id===action.property)) return {game,message:'已持有该房产'}
    const price = game.propertyPrices?.[action.property] ?? definition.price
    const down = action.mortgage ? Math.round(price*definition.down) : price
    if (game.cash < down) return {game,message:action.mortgage?'首付资金不足':'全款资金不足'}
    const loan = price-down
    return {game:{...game,cash:game.cash-down,properties:[...(game.properties??[]),{id:action.property,loan,basis:price,value:price}]},message:`已购入${definition.name} · ${action.mortgage?'按揭':'全款'}`}
  }
  if (action.type === 'SELL_PROPERTY') {
    const property=(game.properties??[]).find(item=>item.id===action.property)
    if(!property) return {game,message:'未持有该房产'}
    const cash=Math.max(0,property.value-property.loan)
    return {game:{...game,cash:game.cash+cash,properties:game.properties!.filter(item=>item.id!==action.property)},message:`卖出结清房贷 · 净回款 ¥${Math.round(cash).toLocaleString()}`}
  }
  if (action.type === 'OPEN_POKER') {
    if ((game.pokerChances ?? 0) < 1 || game.hand?.length) return { game, message: '目前沒有可用牌局' }
    const rng = sequence(game.rng), hand = deal(Math.floor(rng.next() * 4294967296))
    return { game: { ...game, rng: rng.state, pokerChances: (game.pokerChances ?? 1) - 1, hand, handExchanges: 0, actionCards: [], selectedCard: -1 }, message: '三张牌已发，请选牌或亮牌' }
  }
  if (action.type === 'SELECT_CARD') return { game: game.hand?.length && action.index >= 0 && action.index <= 2 ? { ...game, selectedCard: action.index } : game }
  if (action.type === 'EXCHANGE_CARD') {
    const max = game.origin === 'host' ? 2 : 1
    if (!game.hand?.length || action.index < 0 || action.index > 2 || (game.handExchanges ?? 0) >= max || game.cash < 1000) return { game, message: '换牌次数或筹码不足' }
    const rng = sequence(game.rng), seed = Math.floor(rng.next() * 4294967296)
    return { game: { ...game, rng: rng.state, cash: game.cash - 1000, hand: replaceCard(game.hand, action.index, seed), handExchanges: game.handExchanges! + 1, selectedCard: action.index }, message: '换牌完成' }
  }
  if (action.type === 'SHOW_POKER') {
    if (!game.hand?.length) return { game }
    const rank = evaluatePokerHand(game.hand)
    return { game: { ...game, actionCards: drawActionCards(rank.tier, game.origin ?? 'coder', game.rng) }, message: `${rank.name} · 选择一张行动卡` }
  }
  if (action.type === 'TAKE_ACTION') return applyPokerAction(game, action.index)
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

import { evaluateHand as evaluatePokerHand } from './poker'
function applyPokerAction(game: Game, index: number): Outcome {
  const card = game.actionCards?.[index]
  if (!card) return { game }
  let effect: Partial<Game> = {}
  if (card.kind === 'cash') effect.cash = round(game.cash + (card.amount ?? 0))
  if (card.kind === 'tradingDiscount') effect.tradingDiscount = Math.max(game.tradingDiscount ?? 0, card.amount ?? .5)
  if (card.kind === 'financingDiscount') effect.interestDiscount = Math.max(game.interestDiscount ?? 0, card.amount ?? .005)
  if (card.kind === 'catalyst' && card.assetId) {
    const note: Intel = { id: game.reputation + 1, week: Math.min(TOTAL_WEEKS, game.week + 4), contact: 'lin', assetId: card.assetId, badge: `${card.tag} · 看多`, direction: 'bullish', text: `${card.title}：${card.desc}` }
    effect.catalysts = [...game.catalysts, { assetId: card.assetId, pct: card.amount ?? .05 }]
    effect.intel = [note, ...game.intel].slice(0, 120)
  }
  if (card.kind === 'macro') {
    const date = timelineDate(game.week)
    const next = game.macroScript?.find(item => item.startMonth > date.monthIndex)
    const note: Intel = { id: game.reputation + 1, week: Math.min(TOTAL_WEEKS, game.week + 4), contact: 'laolu', badge: '架空周期预警', direction: 'neutral', text: next ? `下一周期：${next.name}，预计持续 ${next.duration} 个月，主线为${next.leaders.join('、')}。` : '当前已处于最后一个架空周期。' }
    effect.intel = [note, ...game.intel].slice(0, 120)
  }
  return { game: { ...game, ...effect, actionCards: [], hand: [], handExchanges: 0 }, message: `${card.title}已生效 · ${card.desc}` }
}

export function reduceGame(game: Game, action: Action): Outcome {
  const outcome = act(game, action)
  return outcome.game === game ? outcome : { ...outcome, game: collect(outcome.game) }
}

export function activeIntel(game: Game, assetId: keyof typeof assetById) {
  return game.intel.find(note => note.assetId === assetId && note.week >= game.week)
}
