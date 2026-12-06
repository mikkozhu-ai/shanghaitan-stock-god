import { quietLife } from '../lifeLine'
import { expect, it } from 'vitest'
import { assets } from '../../content/assets'
import { dateAt } from '../calendar'
import { dividendRate, updateAnnualDividends } from '../dividends'
import { confirmStatement, nextMonth } from '../market'
import { assetById, type Game } from '../model'
import { createGame, reduceGame } from '../state'
import { loadArchive, SAVE_KEY, saveArchive } from '../storage'
import { trade } from '../trading'

const game = () => createGame({ name: '申', origin: 'coder', avatar: 'coder_m', age: 25 }, 41)
const stocks = assets.filter(a => a.category === 'cn' || a.category === 'global')

function restore(raw: string) {
  return loadArchive({ getItem: key => key === SAVE_KEY ? raw : null, setItem() {}, removeItem() {} }).game!
}

it('24 只股票按公司初始利率开局，旧档补齐缺项并逐只修复无效利率', () => {
  const g = game()
  const initial = Object.fromEntries(stocks.map(a => [a.id, a.dividend ?? 0]))
  expect(g.dividendRates).toEqual(initial)
  expect(Object.keys(initial).filter(id => initial[id] === 0)).toEqual(['cn5', 'cn9', 'gl2', 'gl5', 'gl6'])
  trade(g, 'fi12', 'long', 1, .1)
  g.quotes.fi12.defaultLoss = .25 // 旧名单的劣后信用在本周已排定违约
  const legacy = restore(JSON.stringify({ version: 2, game: { ...g, dividendRates: undefined } }))
  expect(legacy.dividendRates).toEqual(initial)
  expect(legacy.positions).toEqual(g.positions)
  expect(legacy.quotes.fi12.price).toBe(g.quotes.fi12.price)
  expect(legacy.quotes.fi12.defaultLoss).toBe(0)
  expect(legacy.quotes.fi12.creditSpread).toBe(0)
  const rates = { cn1: 0, cn2: -1, cn3: 'bad', gl5: .0134, gl9: null, fi1: .02 }
  const repaired = restore(JSON.stringify({ version: 2, game: { ...g, dividendRates: rates } }))
  expect(repaired.dividendRates).toEqual({ ...initial, cn1: 0, gl5: .013 })
})

it('同一董事会情景下，大涨可启动或提高分红，大跌可停派', () => {
  const g = game()
  g.week = 7
  g.script[0].regime = 0
  g.ledger.yearOpeningPrices = { ...g.ledger.openingPrices }
  for (const a of stocks) {
    // 特意使用不同于发盘价、月初价的年初快照。
    g.ledger.yearOpeningPrices[a.id] = g.quotes[a.id].price / 2
  }
  const board = { next: () => .8 }
  const old = { ...g.dividendRates }
  updateAnnualDividends(g, board)
  expect(dividendRate(g, 'cn3')).toBeGreaterThan(old.cn3)
  expect(dividendRate(g, 'cn2')).toBeGreaterThan(old.cn2)
  expect(dividendRate(g, 'cn5')).toBeGreaterThanOrEqual(.005)
  expect(dividendRate(g, 'cn5')).toBeLessThanOrEqual(.015)
  g.script[0].regime = 1
  for (const a of stocks) g.quotes[a.id].price = g.ledger.yearOpeningPrices[a.id] * .05
  updateAnnualDividends(g, { next: () => 0 })
  expect(dividendRate(g, 'cn5')).toBe(0)
  expect(dividendRate(g, 'cn2')).toBe(0)
})

it('正常月结连续跨四年，十二月确认后换表；确认前后存读档均可确定性续玩', () => {
  let g = game()
  let years = 0
  let saved = ''
  function roundTrip(state: Game) {
    expect(saveArchive({ getItem: () => saved, setItem: (_, raw) => { saved = raw }, removeItem() {} },
      { game: state, history: [], crt: false })).toBe(true)
    return restore(saved)
  }
  while (years < 4) {
    quietLife(g)
    const before = { ...g.dividendRates }
    nextMonth(g)
    expect(g.dividendRates).toEqual(before)
    if (dateAt(g.week).month !== 12) {
      confirmStatement(g)
      expect(g.dividendRates).toEqual(before)
      continue
    }
    const replay = roundTrip(g)
    replay.rng = (replay.rng + 1) >>> 0 // 牌局等操作的随机流独立于公司派息
    confirmStatement(replay)
    const january = reduceGame(g, { type: 'CONFIRM_STATEMENT' })
    expect(g.dividendRates).toEqual(before)
    expect(dateAt(january.week).month).toBe(1)
    expect(january.dividendRates).toEqual(replay.dividendRates)
    expect(stocks.filter(a => Math.abs(january.dividendRates[a.id] - before[a.id]) >= .003).length).toBeGreaterThan(2)
    for (const [id, rate] of Object.entries(january.dividendRates)) {
      expect(rate).toBeGreaterThanOrEqual(0)
      expect(rate).toBeLessThanOrEqual(assetById[id].gene === 'growth' ? .035 : assetById[id].gene === 'value' ? .085 : .095)
      expect(rate).toBe(Math.round(rate * 1000) / 1000)
    }
    g = roundTrip(january)
    expect(g.dividendRates).toEqual(january.dividendRates)
    years++
  }
})
