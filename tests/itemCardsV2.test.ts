import { describe, expect, it } from 'vitest'
import { cards, verbMeta, type ItemId } from '../src/content/cards'
import { useItem } from '../src/sim/actions'
import { BARS_PER_DAY } from '../src/sim/calendar'
import { clock } from '../src/sim/model'
import { openNextSession, tickMarket } from '../src/sim/market'
import { createGame } from '../src/sim/state'
import { closePosition, trade } from '../src/sim/trading'

const makeGame = (seed = 41) => createGame({ name: '测试', origin: 'coder', avatar: 'coder_m', age: 27 }, seed)

function giveAndUse(g: ReturnType<typeof makeGame>, card: ItemId, target = 'cn1', direction: 1 | -1 = 1) {
  g.inventory = [card]
  useItem(g, 0, target, direction)
}

function advanceDays(g: ReturnType<typeof makeGame>, days: number) {
  const targetDay = Math.floor(clock(g) / BARS_PER_DAY) + days
  while (Math.floor(clock(g) / BARS_PER_DAY) < targetDay) {
    if (g.closed) openNextSession(g)
    else tickMarket(g)
  }
}

describe('T027 精简 36 张道具卡核心效果', () => {
  it('每档品质恰有 5 张通用卡，5 种动词齐全', () => {
    expect(cards).toHaveLength(36)
    const generic = cards.filter(c => !c.unlockNpcId)
    expect(generic).toHaveLength(30)
    const verbs = Object.keys(verbMeta).sort()
    for (let tier = 1; tier <= 6; tier++) {
      const tierCards = generic.filter(c => c.tier === tier)
      expect(tierCards).toHaveLength(5)
      expect(tierCards.map(c => c.verb).sort()).toEqual(verbs)
    }
    expect(cards.filter(c => !!c.unlockNpcId)).toHaveLength(6)
  })

  it('止损便签在 20 日内跌超 8% 自动平仓', () => {
    const g = makeGame(77)
    expect(trade(g, 'cn1', 'long', 1, .25)).toBe(true)
    giveAndUse(g, 'stopNote', 'cn1')
    expect(g.inventory).toEqual([])
    g.quotes.cn1.price = g.positions.cn1.entry * 0.90
    g.quotes.cn1.steps = Array(60).fill(0)
    tickMarket(g)
    expect(g.positions.cn1).toBeUndefined()
  })

  it('一字板使内股次日直接涨停或跌停，游资连板连续 3 日涨停/跌停', () => {
    const gUp = makeGame(88)
    giveAndUse(gUp, 'limitBoard', 'cn1', 1)
    advanceDays(gUp, 1)
    // 次日第一根柱应直接封涨停
    if (gUp.closed) openNextSession(gUp)
    tickMarket(gUp)
    expect(gUp.quotes.cn1.limitState).toBe('up')

    const gDown = makeGame(88)
    giveAndUse(gDown, 'rally', 'cn1', -1)
    let limitDownDays = 0
    for (let d = 0; d < 4; d++) {
      advanceDays(gDown, 1)
      if (gDown.closed) openNextSession(gDown)
      tickMarket(gDown)
      if (gDown.quotes.cn1.limitState === 'down') limitDownDays++
    }
    expect(limitDownDays).toBeGreaterThanOrEqual(3)
  })

  it('行业内参揭示本页未来 20 日事件，内幕全知透视全部 52 标的未来 10 日', () => {
    const g = makeGame(91)
    giveAndUse(g, 'sectorBrief', 'cn1')
    expect(g.inbox.at(-1)?.title).toContain('行业内参')

    const g2 = makeGame(91)
    giveAndUse(g2, 'omniscient', 'cn1')
    expect(Object.keys(g2.insights)).toHaveLength(52)
  })

  it('股神附体令 5 个交易日内新开仓盈利翻倍', () => {
    const g = makeGame(99)
    giveAndUse(g, 'godMode', 'cn1')
    expect(trade(g, 'cn1', 'long', 1, .25)).toBe(true)
    const p = g.positions.cn1
    expect(p.godMode).toBe(true)
    const baseGain = p.entry * 0.1 * p.qty
    g.quotes.cn1.price = p.entry * 1.1
    closePosition(g, 'cn1', false, true)
    expect(g.ledger.trading).toBeCloseTo(baseGain * 2, 2)
  })
})
