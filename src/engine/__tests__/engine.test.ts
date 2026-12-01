import { describe, expect, it } from 'vitest'
import { events } from '../../data/events'
import { stocks } from '../../data/stocks'
import type { Action, Game } from '../../types/game'
import { lotteryOdds, newGame, reduceGame, resolveEnding, SUBSCRIPTION_DAYS } from '../gameReducer'
import { evolveMarket, MIN_PRICE, round, safePrice } from '../market'
import { random } from '../rng'
import { emptyArchive, loadArchive, recordGame, saveArchive, type StoragePort } from '../storage'
import { borrowingLimit, equity, fee, interestRate, marginWarning, maxBuyLots, quote } from '../trading'

const run = (game: Game, action: Action) => reduceGame(game, action).game
function clearNotices(game: Game) {
  if (game.lottery) game = run(game, { type:'dismissLottery' })
  if (game.event) {
    const story = events.find(event => event.id === game.event)!
    const choice = story.choices.findIndex(option => (option.cash ?? 0) >= 0)
    game = run(game, { type:'choose', choice })
  }
  if (game.eventResult) game = run(game, { type:'dismissEventResult' })
  return game
}
function reach(day: number, seed = 1992) {
  let game = newGame(seed)
  while (game.day < day) game = clearNotices(run(game, { type:'advance' }))
  return game
}

describe('整手交易与费用', () => {
  it('使用 10 股一手，最低 1 元并按分四舍五入', () => {
    expect(fee(185)).toBe(1)
    expect(fee(1234)).toBe(2.47)
    expect(quote(18.5, 1)).toEqual({ shares:10, gross:185, commission:1, cost:186, proceeds:184 })
    expect(maxBuyLots(185.99, 18.5)).toBe(0)
    expect(maxBuyLots(186, 18.5)).toBe(1)
  })

  it('费用纳入加权成本，部分卖出分摊成本并计算已实现收益', () => {
    const id = '600601'
    let game = run(newGame(1992), {type:'trade', stock:id, side:'buy', lots:2})
    expect(game.cash).toBe(9629)
    const at20: Game = { ...game, stocks: { ...game.stocks, [id]: { ...game.stocks[id], price:20 } } }
    game = run(at20, {type:'trade', stock:id, side:'buy', lots:1})
    expect(game.positions[id]?.shares).toBe(30)
    expect(game.positions[id]?.basis).toBe(572)
    expect(game.positions[id]!.basis / 30).toBeCloseTo(19.0666667)
    const at25: Game = { ...game, stocks: { ...game.stocks, [id]: { ...game.stocks[id], price:25 } } }
    game = run(at25, {type:'trade', stock:id, side:'sell', lots:1})
    expect(game.positions[id]).toEqual({ shares:20, basis:381.33 })
    expect(game.realized).toBe(58.33)
    expect(game.wins).toBe(1)
    expect(game.achievements).toContain('profit')
    expect(game.cash).toBe(9677)
    expect(run(game, {type:'liquidate'}).positions).toEqual({})
  })

  it('拒绝超卖、现金不足和非法手数，完整保留输入状态', () => {
    const game = newGame(1992)
    for (const lots of [0, -1, 1.5, Number.NaN, Infinity, 1000000]) {
      expect(run(game, {type:'trade', stock:'600601', side:'buy', lots})).toBe(game)
    }
    expect(run(game, {type:'trade', stock:'600601', side:'sell', lots:1})).toBe(game)
  })
})

describe('确定性市场与情报', () => {
  it('固定种子完全复现，首日利好在隔日兑现', () => {
    expect(newGame(1992)).toEqual(newGame(1992))
    expect(newGame(1992)).not.toEqual(newGame(1993))
    expect(random(1992)).toEqual(random(1992))
    const game = newGame(1992)
    const printed = game.pendingCatalysts[0]
    const baseline = evolveMarket({ ...game, pendingCatalysts:[] })
    const after = run(game, {type:'advance'})
    expect(printed).toEqual({ stock:'600603', pct:.105 })
    expect(after.day).toBe(2)
    expect(after.stocks[printed.stock].price).toBeGreaterThan(baseline.stocks[printed.stock].price)
    expect(after.stocks[printed.stock].price).toBeGreaterThan(15)
  })

  it('同一随机序列下正负催化均真实影响价格', () => {
    const game = { ...newGame(771), pendingCatalysts: [] }
    const id = '600604'
    const price = (pct: number) => evolveMarket({ ...game, pendingCatalysts:[{stock:id,pct}] }).stocks[id].price
    expect(price(.08)).toBeGreaterThan(price(0))
    expect(price(-.08)).toBeLessThan(price(0))
  })

  it('李老板报告预先生成的个股催化，阿强报告两只股票的实际主力阶段', () => {
    const game = { ...newGame(1992), intelRng: 1 }
    const withLi = run(game, {type:'visit', contact:'li'})
    const catalyst = game.pendingCatalysts[2]
    const note = withLi.intel[0]
    expect(note.stock).toBe(catalyst.stock)
    expect(note.direction).toBe(Math.sign(evolveMarket(game).stocks[catalyst.stock].change))
    expect(note.text).toContain('85%')
    expect(withLi.points).toBe(1)
    const withQiang = run(withLi, {type:'visit', contact:'qiang'})
    const notes = withQiang.intel.slice(0,2)
    expect(new Set(notes.map(item => item.stock)).size).toBe(2)
    for (const item of notes) expect(item.badge).toBe(`主力${game.stocks[item.stock!].flow}`)
    expect(run(withQiang, {type:'visit', contact:'kid'})).toBe(withQiang)
    const baseline = evolveMarket({ ...withQiang, pendingCatalysts:[] }).stocks[catalyst.stock].price
    const after = run(withQiang, {type:'advance'})
    expect(Math.sign(after.stocks[catalyst.stock].price - baseline)).toBe(Math.sign(catalyst.pct))
    expect(Math.sign(after.stocks[catalyst.stock].change)).toBe(note.direction)
    expect(after.stocks).toEqual(run(game, {type:'advance'}).stocks)
    expect(after.points).toBe(2)
  })

  it('常规和特大事件保护区间、以分取整和安全底价', () => {
    expect(safePrice(100, -100)).toBe(88)
    expect(safePrice(100, 100)).toBe(116)
    expect(safePrice(100, -100, true)).toBe(85)
    expect(safePrice(100, 100, true)).toBe(122)
    expect(safePrice(1.5, -.12)).toBe(MIN_PRICE)
    expect(safePrice(NaN, NaN)).toBe(MIN_PRICE)
    expect(Number.isFinite(safePrice(Number.MAX_VALUE, .22, true))).toBe(true)
    expect(safePrice(Infinity, -Infinity)).toBe(MIN_PRICE)
    for (const price of [1.5, 1.51, 1.52, 18.53, 432.81, 9871.87]) {
      expect(safePrice(price, Infinity) / price - 1).toBeLessThanOrEqual(.16 + 1e-10)
      expect(safePrice(price, -Infinity) / price - 1).toBeGreaterThanOrEqual(-.12 - 1e-10)
    }
  })
})

describe('借还、计息及风控', () => {
  it('按净资产限制借款，接受部分归还，余额按 1.5% 收息', () => {
    const game = newGame(42)
    expect(borrowingLimit(game)).toBe(10000)
    expect(run(game, {type:'borrow', amount:10000.01})).toBe(game)
    const borrowed = run(game, {type:'borrow', amount:5000})
    expect([borrowed.cash, borrowed.debt, equity(borrowed), borrowingLimit(borrowed)]).toEqual([15000,5000,10000,5000])
    expect(run(borrowed,{type:'repay',amount:5001})).toBe(borrowed)
    const repaid = run(borrowed,{type:'repay',amount:1000})
    expect([repaid.cash,repaid.debt]).toEqual([14000,4000])
    expect(run(repaid,{type:'advance'}).cash).toBe(13940)
  })

  it('爷叔 Lv.3 生效，超过现金的利息转入负债', () => {
    let game = run(newGame(40), {type:'borrow', amount:8000})
    game = run(game, {type:'visit', contact:'uncle'})
    expect(interestRate(game)).toBe(.015)
    game = run(game, {type:'visit', contact:'uncle'})
    expect(game.contacts.uncle).toBe(3)
    expect(interestRate(game)).toBe(.01)
    expect(run(game, {type:'advance'}).cash).toBe(game.cash - 80)
    const lowCash: Game = { ...game, cash:10, positions:{'600601':{shares:600,basis:11100}} }
    const settled = run(lowCash, {type:'advance'})
    expect(settled.cash).toBe(0)
    expect(settled.debt).toBe(8070)
  })

  it('负债 25% 处预警，净资产恰好归零触发强平', () => {
    const game = newGame(7)
    expect(marginWarning({ ...game, cash:1250, debt:1000 })).toBe(true)
    expect(marginWarning({ ...game, cash:1250.01, debt:1000 })).toBe(false)
    const position = {shares:100, basis:1850}
    const market = evolveMarket(game)
    const debt = round(market.stocks['600601'].price * position.shares)
    const doomed = { ...game, debt, cash:round(debt * .015), positions:{'600601':position} }
    const { game: settled, sound } = reduceGame(doomed, {type:'advance'})
    expect(settled.result?.equity).toBe(0)
    expect(settled.result?.ending).toBe('bust')
    expect(settled.positions).toEqual({})
    expect(settled.cash).toBe(0)
    expect(sound).toBe('alarm')
  })
})

describe('四期认购证', () => {
  it('校验窗口、十张上限、现金，次日按种子记账且只开一次', () => {
    expect(SUBSCRIPTION_DAYS).toEqual([4,11,18,24])
    const game = newGame(1992)
    expect(run(game,{type:'subscribe',amount:1})).toBe(game)
    const open = reach(4)
    expect(run(open,{type:'subscribe',amount:11})).toBe(open)
    const lowCash = {...open,cash:299}
    expect(run(lowCash,{type:'subscribe',amount:1})).toBe(lowCash)
    const bought = run(open,{type:'subscribe',amount:10})
    expect(bought.cash).toBe(open.cash - 3000)
    expect(bought.realized).toBe(open.realized - 3000)
    expect(run(bought,{type:'subscribe',amount:1})).toBe(bought)
    const next = run(bought, {type:'advance'})
    expect(next.lottery).toEqual(run(bought,{type:'advance'}).lottery)
    expect(next.lottery?.day).toBe(5)
    expect(next.tickets).toBe(0)
    const { payout, wins } = next.lottery!
    expect(wins).toBeGreaterThan(0)
    expect(payout).toBeGreaterThanOrEqual(wins * 1200)
    expect(payout).toBeLessThanOrEqual(wins * 2200)
    expect(next.cash).toBe(bought.cash + payout)
    expect(next.realized).toBe(bought.realized + payout)
    expect(run(clearNotices(next),{type:'advance'}).lottery).toBeNull()
  })

  it('小宁波排队消耗精力和 200 元，将同一个中间随机值从落签变为中签', () => {
    const open = reach(4)
    const seed = Array.from({length:200}, (_, i) => i).find(i => {
      const [roll] = random(evolveMarket({...open,rng:i}).rng)
      return roll >= .28 && roll < .45
    })!
    const bought = run({...open,rng:seed},{type:'subscribe',amount:1})
    const assisted = run(bought,{type:'visit',contact:'kid',queue:true})
    expect(lotteryOdds(bought)).toBe(.28)
    expect(lotteryOdds(assisted)).toBe(.45)
    expect(assisted.cash).toBe(bought.cash - 200)
    expect(assisted.points).toBe(bought.points - 1)
    expect(run(assisted,{type:'visit',contact:'kid',queue:true})).toBe(assisted)
    expect(run(bought,{type:'advance'}).lottery?.wins).toBe(0)
    const settled = run(assisted,{type:'advance'})
    expect(settled.lottery?.wins).toBe(1)
    expect(lotteryOdds(settled)).toBe(.28)
  })
})

describe('完赛、商战与持久化', () => {
  it.each([
    [500000,'legend'], [499999.99,'tycoon'], [150000,'tycoon'], [149999.99,'elite'],
    [50000,'elite'], [49999.99,'steady'], [15000,'steady'], [14999.99,'rookie'],
    [.01,'rookie'], [0,'bust'], [-1,'bust'],
  ])('净资产 %s 对应 %s', (net, ending) => {
    expect(resolveEnding(net).id).toBe(ending)
    expect(resolveEnding(net, true).id).toBe('bust')
  })

  it('推进 30 次收盘、抽出不重复商战，状态与图表始终使用有限数值', () => {
    expect(new Set(events.map(event => event.id)).size).toBeGreaterThanOrEqual(14)
    for (const seed of [0,1,7,42,1992,4294967295]) {
      let game = newGame(seed)
      const seen = new Set<string>()
      let lastEventDay = 1
      for (let i = 1; i <= 30; i++) {
        expect(game.day).toBe(i)
        expect(game.points).toBe(2)
        expect(game.result).toBeNull()
        game = run(game,{type:'advance'})
        if (game.event) {
          expect(seen.has(game.event)).toBe(false)
          expect([2,3]).toContain(game.day - lastEventDay)
          seen.add(game.event)
          lastEventDay = game.day
          const previous = game
          expect(run(game,{type:'advance'})).toBe(game)
          game = clearNotices(game)
          expect(game.event).toBeNull()
          expect(game.cash).toBeGreaterThanOrEqual(previous.cash)
        }
        expect(Number.isFinite(game.cash)).toBe(true)
        expect(game.cash).toBeGreaterThanOrEqual(0)
        expect(game.curve).toHaveLength(i)
        for (const stock of stocks) {
          expect(game.stocks[stock.id].history.length).toBeLessThanOrEqual(15)
          expect(game.stocks[stock.id].history.every(price => Number.isFinite(price) && price >= MIN_PRICE)).toBe(true)
        }
      }
      expect(game.result?.day).toBe(30)
      expect(game.result?.ending).toBe(resolveEnding(equity(game)).id)
      expect(game.result?.curve).toHaveLength(30)
      expect(run(game,{type:'advance'})).toBe(game)
    }
  })

  it('保留完整进度、情报、行情、战绩、徽章和设置，重复保存不会生成重复战绩', () => {
    const memory = new Map<string,string>()
    const storage: StoragePort = { getItem:key => memory.get(key) ?? null, setItem:(key,value) => {memory.set(key,value)} }
    let game = run(reach(4),{type:'visit',contact:'kid',queue:true})
    game = run(game,{type:'subscribe',amount:3})
    game = run(game,{type:'trade',stock:'600603',side:'buy',lots:2})
    const pending = recordGame({...emptyArchive(), muted:true, tutorial:true},game)
    saveArchive(storage,pending)
    expect(loadArchive(storage)).toEqual(pending)
    expect(run(loadArchive(storage).game!,{type:'advance'})).toEqual(run(game,{type:'advance'}))
    const complete = run({...reach(30),cash:600000},{type:'advance'})
    expect(complete.achievements).toContain('legend')
    const archive = recordGame(recordGame(pending,complete),complete)
    saveArchive(storage,archive)
    expect(loadArchive(storage)).toEqual(archive)
    expect(archive.history).toHaveLength(1)
    expect(archive.medals).toContain('legend')
    memory.forEach((_, key) => memory.set(key,'{invalid'))
    expect(loadArchive(storage)).toEqual(emptyArchive())
  })
})
