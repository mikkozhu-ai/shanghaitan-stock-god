import { describe, expect, it } from 'vitest'
import { assets } from '../../content/assets'
import { BARS_PER_SESSION, calendarAt, isMarketOpen, sessionAt, TICKS } from '../calendar'
import { confirmStatement, nextDay, nextMonth, openNextDay, tickMarket } from '../market'
import { addEffect, forecast } from '../prices'
import { createGame, reduceGame } from '../state'
import { loadArchive, SAVE_KEY } from '../storage'
import { buyHome, closePosition, sellHome, trade } from '../trading'

const game = () => createGame({ name: '陆申', age: 25, origin: 'heir', avatar: 'heir_m' }, 516)

describe('日夜双盘', () => {
  it('北京时间跨零点换日，周五夜盘在周六 04:00 收市', () => {
    const times = ['21:30','21:55','22:20','22:45','23:10','23:35','00:00','00:25',
      '00:50','01:15','01:40','02:05','02:30','02:55','03:20','03:45']
    expect(times.map((_, i) => calendarAt(0, 16 + i).slice(-5))).toEqual(times)
    expect(calendarAt(0, 22)).toBe('2008.11.04 周二 00:00')
    expect(calendarAt(0, 159, true)).toBe('2008.11.08 周六 04:00')
  })

  it('52 个标的只在对应时段跳价，收盘价、走势图和开盘基线各自保留', () => {
    const g = game()
    for (const session of ['day', 'night'] as const) {
      const start = structuredClone(g.quotes)
      for (let bar = 0; bar < BARS_PER_SESSION; bar++) {
        const prices = assets.map(a => g.quotes[a.id].price)
        tickMarket(g)
        for (const [i, a] of assets.entries()) {
          const open = a.category === 'comm' || (session === 'night' ? a.category === 'global' : a.category !== 'global')
          expect(isMarketOpen(a.category, session)).toBe(open)
          expect(g.quotes[a.id].price !== prices[i]).toBe(open)
          if (!open) expect(g.quotes[a.id].history).toEqual(start[a.id].history)
        }
      }
      expect(g.phase).toBe(session === 'day' ? 'breakToNight' : 'breakToDay')
      const snapshot = structuredClone(g)
      tickMarket(g)
      expect(g).toEqual(snapshot)
      expect(trade(g, 'cm1', 'long', 1, .1)).toBe(false)
      openNextDay(g)
      expect(calendarAt(g.week, g.tick).slice(-5)).toBe(session === 'day' ? '21:30' : '09:30')
      for (const a of assets) {
        const reset = g.session === 'night' ? a.category === 'global' : a.category !== 'global'
        expect(g.quotes[a.id].open).toBe(reset ? g.quotes[a.id].price : start[a.id].open)
        expect(g.quotes[a.id].price).toBe(snapshot.quotes[a.id].price)
      }
    }
  })

  it('下单、平仓、房产交割与即时改价卡共用休市判定，大宗跨盘可成交', () => {
    const g = game()
    g.cash = 1e8
    for (const id of ['cn1','fi1','al5','cm1']) expect(trade(g, id, 'long', 1, .1)).toBe(true)
    expect(trade(g, 'gl1', 'short', 2, .1)).toBe(false)
    expect(g.notice).toBe('外股休市 · 夜盘 21:30 开盘')
    g.inventory = ['takeover']
    const blocked = reduceGame(g, { type: 'item', id: 'gl1', slot: 0 })
    expect(blocked.quotes.gl1.price).toBe(g.quotes.gl1.price)
    expect(blocked.inventory).toEqual(g.inventory)
    while (!g.closed) tickMarket(g)
    openNextDay(g)
    for (const id of ['cn1','fi1','al5']) {
      expect(trade(g, id, 'long', 1, .1)).toBe(false)
      closePosition(g, id)
      expect(g.positions[id]).toBeDefined()
      expect(g.notice).toContain('日盘 09:30 开盘')
    }
    expect(buyHome(g, 'al2', true)).toBe(false)
    sellHome(g, 'al1')
    expect(g.homes.al1).toBeDefined()
    expect(trade(g, 'gl1', 'short', 2, .1)).toBe(true)
    closePosition(g, 'cm1')
    expect(g.positions.cm1).toBeUndefined()
    expect(trade(g, 'cm1', 'short', 2, .1)).toBe(true)
    nextDay(g)
    closePosition(g, 'gl1')
    expect(g.positions.gl1).toBeDefined()
  })

  it('两种休整窗口均可快进，月底只在夜盘收盘结算', () => {
    const g = game()
    for (let day = 0; day < 19; day++) {
      while (!g.closed) tickMarket(g)
      if (day % 2) {
        openNextDay(g)
        while (!g.closed) tickMarket(g)
      }
      nextDay(g)
      expect([g.session,g.phase]).toEqual(['day','trading'])
    }
    while (!g.closed) tickMarket(g)
    expect([g.phase,g.pendingStatement]).toEqual(['breakToNight',null])
    openNextDay(g)
    nextMonth(g)
    expect([g.week,g.tick,g.phase,g.pendingStatement?.month]).toEqual([3,159,'statement',0])
    openNextDay(g)
    expect(g.week).toBe(3)
    confirmStatement(g)
    expect([g.week,g.tick,g.session,g.phase]).toEqual([4,0,'day','trading'])
  })

  it('含跨盘行动卡的所有标的预测与余下三周实际收盘相符', () => {
    const g = game()
    nextDay(g)
    while (!g.closed) tickMarket(g)
    for (const id of ['gl1','fi12','cm1']) addEffect(g,'probe',id,2,.05)
    const expected = assets.map(a => forecast(g,a.id,3))
    const base = assets.map(a => g.quotes[a.id].price)
    for (const a of assets) {
      expect(g.quotes[a.id].steps.every((s,i) => isMarketOpen(a.category,sessionAt(i)) || s === 0)).toBe(true)
    }
    for (let week = 0; week < 3; week++) {
      while (g.week === week) nextDay(g)
      assets.forEach((a,i) => expect(g.quotes[a.id].price / base[i] - 1).toBe(expected[i].returns[week]))
    }
  })
})

describe('80 跳周存档迁移', () => {
  it.each([0,7,16,40,79])('旧第 %i 跳恢复报价、当日时刻，未执行的收益只有一份', tick => {
    const g = game()
    g.tick = tick
    for (const q of Object.values(g.quotes)) {
      q.steps = Array.from({length:80}, (_, i) => (i - 40) * .0001)
      q.defaultLoss = 0
    }
    const missing = ['phase', 'session']
    const raw = JSON.stringify({version:2,game:g}, (key,value) => missing.includes(key) ? undefined : value)
    const loaded = loadArchive({getItem:k => k === SAVE_KEY ? raw : null, setItem() {}, removeItem() {}}).game!
    expect(loaded.tick).toBe(32 * Math.floor(tick/16) + tick%16)
    expect(loaded.cash).toBe(g.cash)
    expect(loaded.quotes.gl1.price).toBe(g.quotes.gl1.price)
    for (const a of assets) {
      const q = loaded.quotes[a.id]
      expect(q.steps).toHaveLength(TICKS)
      expect(q.steps.every((s,i) => isMarketOpen(a.category,sessionAt(i)) || s === 0)).toBe(true)
      const compound = g.quotes[a.id].steps.slice(tick).reduce((m,s) => m*(1+s),1)
      expect(forecast(loaded,a.id,1).returns[0]).toBeCloseTo(compound - 1,12)
    }
  })
  it('旧档行动卡按剩余收益迁入各自活跃时段，过期卡不再影响夜盘', () => {
    const g = game()
    g.tick = 7
    for (const q of Object.values(g.quotes)) {
      q.steps = Array(80).fill(0)
      q.defaultLoss = 0
    }
    const ids = ['cn1','gl1','cm1']
    g.effects = ids.map(assetId => ({id:'probe', assetId, start:2, until:20, rate:.01}))
    g.effects.push({id:'chill', assetId:'gl1', start:1, until:5, rate:-.1})
    const raw = JSON.stringify({version:2,game:g}, (k,v) => ['session','phase'].includes(k) ? undefined : v)
    const restored = loadArchive({getItem:k => k===SAVE_KEY ? raw : null, setItem() {}, removeItem() {}}).game!
    for (const id of ids) expect(forecast(restored,id,1).returns[0]).toBeCloseTo(1.01 ** 13 - 1,12)
  })
  it.each([false,true])('旧收盘档恢复后不会重复定价或结账，待结算 %s', monthEnd => {
    const g = game()
    if (monthEnd) nextMonth(g)
    g.closed = true
    g.tick = monthEnd ? 79 : 15
    for (const q of Object.values(g.quotes)) q.steps = Array(80).fill(.001)
    const raw = JSON.stringify({version:2,game:g}, (k,v) => ['session','phase'].includes(k) ? undefined : v)
    const restored = loadArchive({getItem:k => k===SAVE_KEY ? raw : null, setItem() {}, removeItem() {}}).game!
    expect(restored.phase).toBe(monthEnd ? 'statement' : 'breakToDay')
    expect(restored.pendingStatement).toEqual(g.pendingStatement)
    if (monthEnd) confirmStatement(restored)
    else openNextDay(restored)
    expect(restored.quotes.cn1.price).toBe(g.quotes.cn1.price)
    expect(restored.cash).toBe(g.cash)
    expect(restored.tick).toBe(monthEnd ? 0 : 32)
    expect(restored.session).toBe('day')
  })
})
