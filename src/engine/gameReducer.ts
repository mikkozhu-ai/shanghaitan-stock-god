import { eventById, events } from '../data/events'
import { contactById } from '../data/contacts'
import { endings } from '../data/endings'
import { moodHeadline, newsTemplates } from '../data/newsTemplates'
import { stockById, stocks } from '../data/stocks'
import type { AchievementId, Action, Game, Intel, Outcome, Result } from '../types/game'
import { evolveMarket, initialMarket, prepareMarket, round } from './market'
import { sequence } from './rng'
import { accrueInterest, amountValid, equity, INITIAL_CASH, LOT_SIZE, marginWarning, settleFinancing, trade } from './trading'

export const SUBSCRIPTION_DAYS = [4, 11, 18, 24]
export const TICKET_PRICE = 300
export const TICKET_LIMIT = 10
export const lotteryOpen = (day: number) => SUBSCRIPTION_DAYS.includes(day)
export const lotteryOdds = (game: Game) => game.boosted ? .45 : .28
export const visitFee = (game: Game, contact: keyof typeof contactById, queue = false) => {
  if (queue) return 200
  if (contact === 'li') return Math.min(600, Math.max(300, Math.floor(equity(game) * .06 / 50) * 50))
  return contactById[contact].fee
}
export const resolveEnding = (net: number, bust = false) =>
  bust || net <= 0 ? endings[5] : endings.find(ending => net >= ending.floor) ?? endings[5]

export function newGame(seed: number, id = `1992-${seed >>> 0}`): Game {
  const rng = sequence(seed)
  const eventDeck = events.map(event => event.id)
  for (let i = eventDeck.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1))
    ;[eventDeck[i], eventDeck[j]] = [eventDeck[j], eventDeck[i]]
  }
  const nextEvent = 3 + Number(rng.next() >= .5)
  return {
    id, ...prepareMarket(1, rng.state), intelRng: (seed ^ 0xab319104) >>> 0, day: 1, cash: INITIAL_CASH, debt: 0,
    stocks: initialMarket(), positions: {}, newsRead: false, points: 2,
    contacts: { uncle: 1, li: 1, qiang: 1, kid: 1 }, intel: [], reputation: 0,
    tickets: 0, boosted: false, lottery: null, lifetimeWins: 0, nextEvent, eventDeck,
    event: null, eventResult: null, receivables: [], trades: 0, sales: 0, wins: 0, realized: 0,
    usedLeverage: false, curve: [], bestDay: 0, achievements: [], result: null,
  }
}

function collect(game: Game): Game {
  const unlocked = new Set<AchievementId>(game.achievements)
  const net = equity(game)
  if (game.wins > 0) unlocked.add('profit')
  if (game.lifetimeWins >= 3) unlocked.add('lottery')
  if (game.usedLeverage && net >= 50000) unlocked.add('leverage')
  if (game.reputation >= 15) unlocked.add('social')
  if (game.bestDay >= 5000) unlocked.add('daily')
  if (game.result && game.result.ending !== 'bust') {
    if (net > INITIAL_CASH) unlocked.add('red')
    if (net >= 15000 && game.debt === 0) unlocked.add('debtfree')
    if (game.result.ending === 'legend') unlocked.add('legend')
  }
  return { ...game, achievements: [...unlocked] }
}

function finish(game: Game, bust: boolean): Outcome {
  const net = equity(game)
  const result: Result = {
    id: game.id, day: game.day, ending: resolveEnding(net, bust).id, equity: net,
    trades: game.trades, sales: game.sales, wins: game.wins, bestDay: game.bestDay,
    reputation: game.reputation, curve: game.curve,
  }
  const outstanding = bust ? round(Math.max(0, -net)) : game.debt
  return {
    game: { ...game, result, ...(bust ? { positions: {}, cash: 0, debt: outstanding, receivables: [] } : {}) },
    sound: bust ? 'alarm' : 'bell',
  }
}

function advance(game: Game): Outcome {
  const moved = evolveMarket(game)
  const rng = sequence(moved.rng)
  const nextDay = Math.min(30, game.day + 1)
  const due = game.receivables.filter(item => item.day <= nextDay)
  const returned = due.reduce((sum, item) => sum + item.amount, 0)
  const tickets = game.tickets
  let wins = 0
  let payout = 0
  for (let i = 0; i < tickets; i++) {
    if (rng.next() < lotteryOdds(game)) {
      wins++
      payout += 1200 + Math.floor(rng.next() * 1001)
    }
  }
  let settled = accrueInterest({ ...game, ...moved })
  const bust = equity(settled) <= 0
  settled = {
    ...settled,
    rng: rng.state,
    receivables: settled.receivables.filter(item => item.day > nextDay),
    cash: round(settled.cash + (bust ? 0 : payout + returned)),
    realized: round(settled.realized + (bust ? 0 : payout)),
    lottery: !bust && tickets > 0 ? { day: nextDay, tickets, wins, payout } : null,
    lifetimeWins: game.lifetimeWins + (bust ? 0 : wins),
    tickets: 0, boosted: false,
  }
  const net = equity(settled)
  const previous = game.curve.at(-1) ?? INITIAL_CASH
  settled = { ...settled, curve: [...game.curve, net], bestDay: Math.max(game.bestDay, round(net - previous)) }
  if (bust || game.day === 30) return finish(settled, bust)

  const event = nextDay === game.nextEvent && nextDay < 30 ? game.eventDeck[0] ?? null : null
  const nextEvent = event ? nextDay + 2 + Number(rng.next() >= .5) : game.nextEvent
  const sound = marginWarning(settled) && !marginWarning(game) ? 'alarm' : wins ? 'win' : 'bell'
  return {
    game: { ...settled, ...prepareMarket(nextDay, rng.state), day: nextDay, points: 2, newsRead: false,
      event, nextEvent, eventDeck: event ? game.eventDeck.slice(1) : game.eventDeck },
    message: returned ? `厂友归还 ¥${returned.toLocaleString('zh-CN')}` : undefined,
    sound,
  }
}

function visit(game: Game, contact: keyof typeof contactById, queue = false): Outcome {
  if (game.points <= 0) return { game, message: '今天的行动点已用完' }
  if (queue && (contact !== 'kid' || !lotteryOpen(game.day) || game.boosted))
    return { game, message: '本期无法再次安排排队' }
  const cost = visitFee(game, contact, queue)
  if (game.cash < cost) return { game, message: '可用现金不足' }

  const level = Math.min(5, game.contacts[contact] + 1)
  const source = contactById[contact].name
  const note = (text: string): Intel => ({ day: game.day, source, text })
  const rng = sequence(game.intelRng)
  let notes: Intel[]
  if (queue) {
    notes = [note('小宁波已在柜台前占好位置，本期全部认购证中签率升至 45%。')]
  } else if (contact === 'uncle') {
    const { label, detail } = moodHeadline(game.mood)
    notes = [note(`明日大盘「${label}」。${detail}${label === '偏多' ? '可留意高弹性题材。' : '优先看防御板块和现金余量。'}`)]
  } else if (contact === 'qiang') {
    const first = Math.floor(rng.next() * stocks.length)
    const second = (first + 1 + Math.floor(rng.next() * (stocks.length - 1))) % stocks.length
    notes = [stocks[first], stocks[second]].map(stock => {
      const flow = game.stocks[stock.id].flow
      return { ...note(`${stock.name}主力正处于${flow}，这批筹码会影响次日开盘。`), stock: stock.id, badge: `主力${flow}`, direction: flow === '派发' ? -1 : 1 }
    })
  } else {
    // The newspaper prints the first two catalysts; private sources can reveal the unprinted one.
    const catalyst = contact === 'li' ? game.pendingCatalysts[2] : game.pendingCatalysts[Math.floor(rng.next() * 3)]
    const confidence = contact === 'li' ? Math.min(.95, .80 + level * .025) : .70
    const expectedMove = contact === 'li' ? evolveMarket(game).stocks[catalyst.stock].change : catalyst.pct
    const direction = (Math.sign(expectedMove) || Math.sign(catalyst.pct)) * (rng.next() < confidence ? 1 : -1)
    const stock = stockById[catalyst.stock]
    const sign = direction > 0 ? 'up' : 'down'
    notes = contact === 'li'
      ? [{ ...note(`${stock.name}明日${direction > 0 ? '看涨' : '看跌'}。包厢口风可信度 ${Math.round(confidence * 100)}%。`), stock: stock.id, badge: direction > 0 ? '内幕看涨' : '内幕预警', direction }]
      : [note(`${stock.sector} · ${newsTemplates[stock.id][sign]}。可信度约 70%。`)]
  }
  return {
    game: { ...game, intelRng: rng.state, cash: round(game.cash - cost), points: game.points - 1,
      contacts: { ...game.contacts, [contact]: level }, intel: [...notes, ...game.intel],
      reputation: game.reputation + 1, boosted: game.boosted || queue },
    message: notes[0].text, sound: 'paper',
  }
}

function choose(game: Game, index: number): Outcome {
  const choice = game.event ? eventById[game.event]?.choices[index] : undefined
  if (!choice) return { game }
  const cash = round(game.cash + (choice.cash ?? 0))
  if (cash < 0) return { game, message: '可用现金不足' }
  const pendingCatalysts = [...game.pendingCatalysts]
  const intel = [...game.intel]
  if (choice.catalyst) {
    const [stock, pct] = choice.catalyst
    const i = pendingCatalysts.findIndex(item => item.stock === stock)
    if (i < 0) pendingCatalysts.push({ stock, pct })
    else pendingCatalysts[i] = { stock, pct }
    intel.unshift({ day: game.day, source: '商战快讯', stock, badge: '商战催化', direction: Math.sign(pct), text: choice.result })
  }
  const receivables = choice.loan
    ? [...game.receivables, { day: Math.min(30, game.day + 5), amount: 2800 }]
    : game.receivables
  return { game: { ...game, cash, intel, pendingCatalysts, receivables, event: null,
    eventResult: choice.result, exceptional: game.exceptional || Boolean(choice.catalyst),
    reputation: game.reputation + (choice.reputation ?? 0) }, sound: 'paper' }
}

function act(game: Game, action: Action): Outcome {
  if (game.result) return { game }
  if (action.type === 'choose') return choose(game, action.choice)
  if (action.type === 'dismissLottery') return { game: { ...game, lottery: null } }
  if (action.type === 'dismissEventResult') return { game: { ...game, eventResult: null } }
  if (game.event || game.lottery || game.eventResult) return { game, message: '请先处理今日消息' }
  switch (action.type) {
    case 'trade': return trade(game, action.stock, action.side, action.lots)
    case 'liquidate': {
      let next = game
      for (const stock of stocks) {
        const position = next.positions[stock.id]
        if (position) next = trade(next, stock.id, 'sell', position.shares / LOT_SIZE).game
      }
      return next === game ? { game } : { game: next, message: '全部持仓已卖出', sound: 'sell' }
    }
    case 'borrow':
    case 'repay': return settleFinancing(game, action.type, action.amount)
    case 'subscribe': {
      if (!lotteryOpen(game.day)) return { game, message: '今日没有认购证窗口' }
      const cost = action.amount * TICKET_PRICE
      if (!amountValid(action.amount) || action.amount + game.tickets > TICKET_LIMIT || cost > game.cash)
        return { game, message: '超过认购上限或可用现金不足' }
      return { game: { ...game, cash: round(game.cash - cost), tickets: game.tickets + action.amount,
        realized: round(game.realized - cost) }, message: `已申购 ${action.amount} 张 · 明日开奖`, sound: 'buy' }
    }
    case 'visit': return visit(game, action.contact, action.queue)
    case 'advance': return advance(game)
    case 'read': return { game: game.newsRead ? game : { ...game, newsRead: true } }
  }
}

export function reduceGame(game: Game, action: Action): Outcome {
  const outcome = act(game, action)
  return outcome.game === game ? outcome : { ...outcome, game: collect(outcome.game) }
}
