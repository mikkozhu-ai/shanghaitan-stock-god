
import { describe, expect, it } from 'vitest'
import { assetById, assets, categories } from '../../data/assets'
import { eraFor, TOTAL_WEEKS } from '../../data/eras'
import { eventById, events } from '../../data/events'
import type { Action, AssetId, Game, Outlook } from '../../types/game'
import { activeIntel, EVENT_WEEKS, newGame, reduceGame, resolveEnding } from '../gameReducer'
import { auctionCatalyst, auctionSeason, expectedMove, round } from '../market'
import { emptyArchive, loadArchive, recordGame, SAVE_KEY, saveArchive, type StoragePort } from '../storage'
import { borrowingLimit, equity, holdingValue, interestRate, marginWarning, maxBuyLots, quote } from '../trading'

const run = (game: Game, action: Action) => reduceGame(game, action).game
const tick = (game: Game) => run(game, { type: 'TICK_LIVE' })
const settle = (game: Game) => run(game, { type: 'SETTLE_WEEK' })
const buy = (game: Game, assetId: AssetId, lots = 1) => run(game, { type: 'trade', assetId, side: 'buy', lots })
const sell = (game: Game, assetId: AssetId, lots = 1) => run(game, { type: 'trade', assetId, side: 'sell', lots })
const visit = (game: Game, contact: keyof Game['contacts']) => run(game, { type: 'visit', contact })

function neutralOutlook(mood = 0): Outlook {
  const outlook = { mood, signals: { ...newGame(2008).outlook.signals }, auctionDraw: .99 }
  for (const asset of assets) outlook.signals[asset.id] = 0
  return outlook
}

function memoryStorage() {
  const values = new Map<string, string>()
  const storage: StoragePort = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => { values.set(key, value) },
    removeItem: key => { values.delete(key) },
  }
  return storage
}

describe('四分类与交易', () => {
  it('逐一校验 18 个独立标的的名称、编号、开局报价与地区，并可在开局买入每一只', () => {
    const expected = {
      maoyun: ['601519', '沪江茅韵', 118, 'stocks', 'cn_stock'],
      ningneng: ['301750', '浦江宁能', 36.5, 'stocks', 'cn_stock'],
      zhaoshang: ['601036', '申城招商行', 15.8, 'stocks', 'cn_stock'],
      yixie: ['301760', '东方医械', 48, 'stocks', 'cn_stock'],
      qingguo: ['QGTK', '青果科技', 62, 'stocks', 'global_stock'],
      qie: ['QEHL', '企鹅互联', 44, 'stocks', 'global_stock'],
      dianju: ['DJQC', '电驹汽车', 28.5, 'stocks', 'global_stock'],
      yingsuan: ['YSXP', '英算芯片', 32, 'stocks', 'global_stock'],
      cn10y: ['019501', '十年国债', 100, 'bonds'],
      treasury_short: ['204001', '短期国债', 100, 'bonds'],
      gold: ['AU9999', '沪金现货（黄金）', 215, 'commodities'],
      copper: ['CU8888', '沪铜主力（铜）', 380, 'commodities'],
      oil: ['OIL888', '国际原油（石油）', 420, 'commodities'],
      crypto: ['BTCX', '比特链（数字币）', 85, 'commodities'],
      painting: ['ART01', '海派名家字画', 6800, 'collectibles'],
      porcelain: ['ART02', '清代官窑青花', 15500, 'collectibles'],
      watch: ['ART03', '瑞士限量名表', 9200, 'collectibles'],
      liquor: ['ART04', '陈年稀缺佳酿', 4200, 'collectibles'],
    }
    const game = newGame(2008)
    expect(categories.map(category => category.id)).toEqual(['stocks', 'bonds', 'commodities', 'collectibles'])
    expect(assets).toHaveLength(18)
    expect(new Set(assets.map(asset => asset.code)).size).toBe(18)
    expect(Object.keys(game.market)).toHaveLength(18)
    expect(game.cash).toBe(100_000)
    for (const asset of assets) {
      const { id, code, name, initial, category, region } = asset
      expect([code, name, initial, category, ...(region ? [region] : [])]).toEqual(expected[id])
      expect(game.market[id]).toEqual({ price: initial, close: initial, history: [initial], tickChange: 0 })
      expect(buy(game, id).positions[id]).toBeDefined()
    }
  })

  it.each([
    { id: 'maoyun', price: 1000, units: 10, commission: 15, min: 1 },
    { id: 'cn10y', price: 1000, units: 10, commission: 2, min: 1 },
    { id: 'gold', price: 10_000, units: 1, commission: 12, min: 1 },
    { id: 'porcelain', price: 10_000, units: 1, commission: 120, min: 10 },
  ] as const)('正确计算 $id 的交易单位、双向费用和最低佣金', ({ id, price, units, commission, min }) => {
    expect(quote(id, price, 1)).toEqual({ units, gross: 10_000, commission, cost: 10_000 + commission, proceeds: 10_000 - commission })
    expect(quote(id, 1, 1).commission).toBe(min)
    const game = newGame(2008)
    const marketPrice = game.market[id].price
    const fill = quote(id, marketPrice, 1)
    const bought = buy(game, id)
    expect(bought.positions[id]).toEqual({ units, basis: fill.cost })
    expect(bought.cash).toBe(round(game.cash - fill.cost))
    const sold = sell(bought, id)
    expect(sold.positions[id]).toBeUndefined()
    expect(sold.cash).toBe(round(bought.cash + fill.proceeds))
    expect(sold.realized[assetById[id].category]).toBe(round(-2 * fill.commission))
    expect(maxBuyLots(id, fill.cost - .01, marketPrice)).toBe(0)
    expect(maxBuyLots(id, fill.cost, marketPrice)).toBe(1)
  })

  it('拒绝零、负数、小数、溢出订单、超卖和预算外订单，部分卖出分摊成本', () => {
    const game = newGame(52)
    for (const lots of [0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER]) {
      expect(buy(game, 'painting', lots)).toBe(game)
    }
    expect(sell(game, 'painting')).toBe(game)
    const held = buy(game, 'painting', 3)
    const remaining = sell(held, 'painting', 1)
    expect(remaining.positions.painting).toEqual({ units: 2, basis: round(held.positions.painting!.basis * 2 / 3) })
    expect(sell(remaining, 'painting', 3)).toBe(remaining)
  })
})

describe('盘中节拍与周结', () => {
  it('五次节拍逐条刷新资讯和行情，只有周五落盘并进入下一周', () => {
    let game = newGame(108)
    expect(game.news).toEqual([])
    for (let day = 1; day <= 5; day++) {
      const before = game
      game = tick(before)
      expect(game.news).toHaveLength(day)
      expect(game.news[0]).toMatchObject({ id: `1-${day}`, week: 1, dayOfWeek: day })
      expect(game.news[0].time).toMatch(/^\d\d:\d\d$/)
      expect(game.news[0].title).not.toBe('')
      expect(['bullish', 'bearish', 'neutral']).toContain(game.news[0].direction)
      expect(game.news[0].assetId ? assetById[game.news[0].assetId].category : 'macro').toBe(game.news[0].category)
      expect(assets.some(({ id }) => game.market[id].price !== before.market[id].price)).toBe(true)
      for (const quote of Object.values(game.market)) {
        expect(Number.isFinite(quote.price)).toBe(true)
        expect(quote.price).toBeGreaterThan(0)
        expect(quote.history).toHaveLength(day === 5 ? 2 : 1)
      }
      for (const { id } of assets) expect(game.market[id].tickChange).toBe(game.market[id].price - before.market[id].price)
      if (day < 5) {
        expect(game.week).toBe(1)
        expect(game.dayOfWeek).toBe(day)
        expect(game.reports).toHaveLength(0)
      }
    }
    expect(game).toMatchObject({ week: 2, dayOfWeek: 0, points: 3, event: null, equityHistory: [100_000, 100_000] })
    expect(game.reports).toEqual([{ week: 1, equity: 100_000, change: 0, coupons: 0, interest: 0 }])
    const withoutFlash = (state: Game) => ({ ...state, market: assets.map(({ id }) => {
      const { price, history, close } = state.market[id]
      return { price, history, close }
    }) })
    expect(withoutFlash(game)).toEqual(withoutFlash(settle(newGame(108))))
    expect(withoutFlash(game)).toEqual(withoutFlash(settle(tick(tick(newGame(108))))))
  })

  it('兑现各篇章的独立趋势，且同一配置下资讯多空双向改变收盘', () => {
    expect([1, 10, 11, 20, 21, 30, 31, 40].map(week => eraFor(week).year))
      .toEqual([2008, 2010, 2011, 2015, 2016, 2020, 2021, 2025])
    expect([1, 11, 21, 31].map(week => eraFor(week).title)).toEqual([
      '陆家嘴寒冬与四万亿复苏', '浦东自贸与移动互联浪潮', '核心资产与新能源崛起', '全球宽松与算力新纪元',
    ])
    const neutral = neutralOutlook()
    const opening = { ...newGame(24), outlook: neutral }
    const closeInWeek = (week: number, id: AssetId) => settle({ ...opening, week }).market[id].price
    expect(closeInWeek(3, 'ningneng')).toBeLessThan(closeInWeek(23, 'ningneng'))
    expect(closeInWeek(23, 'yingsuan')).toBeLessThan(closeInWeek(38, 'yingsuan'))
    expect(expectedMove('qingguo', 12, neutral)).toBeGreaterThan(expectedMove('qingguo', 2, neutral))
    expect(expectedMove('maoyun', 12, neutral)).toBeLessThan(0)
    expect(expectedMove('cn10y', 1, neutralOutlook(-.09))).toBeGreaterThan(expectedMove('cn10y', 1, neutral))
    expect(expectedMove('zhaoshang', 1, neutralOutlook(-.09))).toBeLessThan(expectedMove('zhaoshang', 1, neutral))
    const beforeBulletin = tick(opening)
    const withSignal = (signal: number) => tick({
      ...beforeBulletin,
      outlook: { ...neutral, signals: { ...neutral.signals, maoyun: signal } },
    })
    const up = withSignal(1)
    const down = withSignal(-1)
    expect(up.news[0]).toMatchObject({ assetId: 'maoyun', direction: 'bullish' })
    expect(down.news[0]).toMatchObject({ assetId: 'maoyun', direction: 'bearish' })
    const isolateNews = (game: Game) => settle({ ...game, outlook: neutral }).market.maoyun.close
    expect(isolateNews(up)).toBeGreaterThan(isolateNews(withSignal(0)))
    expect(isolateNews(down)).toBeLessThan(isolateNews(withSignal(0)))
    expect(settle(newGame(24)).market.ningneng).not.toEqual(settle(newGame(25)).market.ningneng)
  })

  it('商战抉择将本期催化写入标的收盘，无资金时仍可选免费方案恢复交易', () => {
    const game = { ...newGame(25), event: 'lab', week: 21 }
    const invested = run(game, { type: 'choose', choice: 0 })
    const passed = run(game, { type: 'choose', choice: 1 })
    expect(invested).toMatchObject({ cash: 99_320, reputation: 2, event: null })
    expect(settle(invested).market.ningneng.close).toBeGreaterThan(settle(passed).market.ningneng.close)
    const shortOfCash = { ...game, cash: 0 }
    expect(run(shortOfCash, { type: 'choose', choice: 0 })).toBe(shortOfCash)
    expect(run(shortOfCash, { type: 'choose', choice: 1 }).event).toBeNull()
  })

  it('春秋场及人脉情报在下周真实影响藏品，仅消耗每周三个行动点', () => {
    const game = settle(newGame(15))
    expect(game.week).toBe(2)
    const setup = { ...game, nextOutlook: { ...neutralOutlook(), auctionDraw: .75 } }
    const afterVisit = visit(setup, 'shen')
    const lin = visit(afterVisit, 'lin')
    const zhang = visit(lin, 'zhang')
    expect(zhang.points).toBe(0)
    expect(zhang.contacts).toMatchObject({ shen: 2, lin: 2, zhang: 2 })
    expect(visit(zhang, 'laolu')).toBe(zhang)
    const linNote = lin.intel[0]
    expect(linNote.text).toContain('85%')
    const linAsset = assetById[linNote.assetId!]
    expect(linAsset.region === 'global_stock' || linAsset.category === 'commodities').toBe(true)
    expect(activeIntel(lin, linAsset.id)).toBe(linNote)
    expect(assetById[zhang.intel[0].assetId!].region).toBe('cn_stock')
    expect(zhang.intel[0].badge).toMatch(/主力(吸筹|派发)/)
    expect(auctionSeason(3)).toBe('春拍')
    expect(auctionSeason(8)).toBe('秋拍')
    const boostedWeek = settle(zhang)
    const baseWeek = settle(setup)
    expect(boostedWeek.points).toBe(3)
    expect(boostedWeek.auctionBoost).toBeGreaterThan(0)
    expect(boostedWeek.nextAuctionBoost).toBe(0)
    expect(auctionCatalyst(3, boostedWeek.outlook, boostedWeek.auctionBoost)).toBeGreaterThan(0)
    expect(auctionCatalyst(3, baseWeek.outlook, baseWeek.auctionBoost)).toBeLessThan(0)
    expect(settle(boostedWeek).market.painting.close).toBeGreaterThan(settle(baseWeek).market.painting.close)
  })

  it('周结按两种国债的周收盘市值累计派息，盘中及空仓不发放', () => {
    const initial = buy(buy(newGame(42), 'cn10y', 30), 'treasury_short', 30)
    const firstTick = tick(initial)
    expect(firstTick.coupons).toBe(0)
    expect(firstTick.cash).toBe(initial.cash)
    expect(assetById.cn10y.yield).toBe(.036)
    expect(assetById.treasury_short.yield).toBe(.025)
    let game = firstTick
    let cumulative = 0
    for (let week = 1; week <= 4; week++) {
      const cash = game.cash
      game = settle(game)
      const coupon = round(round(holdingValue(game, 'cn10y') * .036 / 52) + round(holdingValue(game, 'treasury_short') * .025 / 52))
      expect(coupon).toBeGreaterThan(34)
      expect(coupon).toBeLessThan(37)
      expect(game.cash).toBe(round(cash + coupon))
      cumulative = round(cumulative + coupon)
      expect(game.coupons).toBe(cumulative)
      expect(game.reports[0].coupons).toBe(coupon)
    }
    expect(settle(newGame(42)).coupons).toBe(0)
  })

  it('最高融至一倍净资产，区分普通利率与老陆 Lv.3 利率，支持部分还款', () => {
    const opening = newGame(8)
    expect(borrowingLimit(opening)).toBe(100_000)
    expect(run(opening, { type: 'borrow', amount: 100_000.01 })).toBe(opening)
    const borrowed = run(opening, { type: 'borrow', amount: 100_000 })
    expect(borrowed.cash).toBe(200_000)
    expect(borrowingLimit(borrowed)).toBe(0)
    expect(interestRate(borrowed)).toBe(.022)
    expect(settle(borrowed)).toMatchObject({ cash: 197_800, debt: 100_000, interest: 2_200 })
    expect(settle(borrowed).reports[0]).toMatchObject({ interest: 2_200, equity: 97_800 })
    const friendly = visit(visit(borrowed, 'laolu'), 'laolu')
    expect(friendly.contacts.laolu).toBe(3)
    expect(friendly.intel[0].text).toMatch(/(股市|国债|大宗\/币)相对占优/)
    expect(interestRate(friendly)).toBe(.014)
    expect(settle(friendly)).toMatchObject({ cash: 198_600, debt: 100_000, interest: 1_400 })
    expect(run(borrowed, { type: 'repay', amount: 12_000 })).toMatchObject({ cash: 188_000, debt: 88_000 })
  })

  it('25% 红色警戒含边界，现金不足部分利息计入负债，净资产为零或负数触发强平', () => {
    const opening = newGame(99)
    expect(marginWarning({ ...opening, cash: 2_500, debt: 2_000 })).toBe(true)
    expect(marginWarning({ ...opening, cash: 2_500.01, debt: 2_000 })).toBe(false)
    const debtOnly = settle({ ...opening, cash: 0, debt: 2_000 })
    expect(debtOnly).toMatchObject({ cash: 0, debt: 2044, result: { ending: 'bust', equity: -2044 } })
    expect(settle({ ...opening, cash: 2044, debt: 2_000 })).toMatchObject({
      cash: 0, debt: 0, positions: {}, result: { ending: 'bust', equity: 0 },
    })
    const holding = buy(opening, 'gold')
    const distressed = settle({ ...holding, cash: 0, debt: 5_000 })
    expect(distressed.positions).toEqual({})
    expect(distressed.result?.ending).toBe('bust')
    expect(distressed.result?.contributions.commodities).not.toBe(0)
    expect(equity(distressed)).toBe(distressed.result?.equity)
    expect(tick(distressed)).toBe(distressed)
  })
})

describe('40 周长局与结局', () => {
  it.each([1, 2008, 2025, 78901])('种子 %i 完整模拟，保留有效行情、快讯、周报与不重复事件', seed => {
    expect(events.length).toBeGreaterThanOrEqual(12)
    expect(new Set(events.map(event => event.id)).size).toBe(events.length)
    expect(new Set(events.map(event => event.title)).size).toBe(events.length)
    let game = newGame(seed)
    expect(game).toEqual(newGame(seed))
    for (const id of ['qingguo', 'cn10y', 'copper', 'painting'] as const) game = buy(game, id, 2)
    expect(game.achievements).toContain('diversified')
    game = run(game, { type: 'borrow', amount: 5000 })
    const sceneWeeks: number[] = []
    const scenes = new Set<string>()
    const titles = new Set<string>()
    for (let week = 1; week <= TOTAL_WEEKS; week++) {
      for (let day = 1; day <= 5; day++) {
        const previous = game.market
        game = tick(game)
        const latest = game.news[0]
        expect(latest.id).toBe(`${week}-${day}`)
        expect(titles.has(latest.title)).toBe(false)
        titles.add(latest.title)
        expect(game.news).toHaveLength(Math.min(60, (week - 1) * 5 + day))
        expect([game.cash, game.debt, game.coupons, game.interest, equity(game)].every(Number.isFinite)).toBe(true)
        expect(game.cash).toBeGreaterThanOrEqual(0)
        expect(game.debt).toBeGreaterThanOrEqual(0)
        for (const { price, history, tickChange } of Object.values(game.market)) {
          expect(price).toBeGreaterThan(0)
          expect(Number.isFinite(price) && Number.isFinite(tickChange)).toBe(true)
          expect(history.every(close => Number.isFinite(close) && close > 0)).toBe(true)
          expect(history).toHaveLength(Math.min(20, week + Number(day === 5)))
        }
        if (day === 5) {
          expect(Math.abs(game.market.cn10y.close / previous.cn10y.close - 1)).toBeLessThanOrEqual(.0041)
          expect(Math.abs(game.market.treasury_short.close / previous.treasury_short.close - 1)).toBeLessThanOrEqual(.0011)
        }
      }
      expect(game.reports[0].week).toBe(week)
      expect(game.equityHistory).toHaveLength(week + 1)
      if (game.event) {
        const scene = game.event
        expect(eventById.get(scene)?.availableFrom).toBeLessThanOrEqual(game.week)
        expect(scenes.has(scene)).toBe(false)
        expect(settle(game)).toBe(game)
        expect(tick(game)).toBe(game)
        sceneWeeks.push(week)
        scenes.add(scene)
        game = run(game, { type: 'choose', choice: 1 })
        expect(game.event).toBeNull()
      }
    }
    expect(sceneWeeks).toEqual(EVENT_WEEKS)
    expect(game.reports).toHaveLength(40)
    expect(game.result).toMatchObject({ week: 40, equity: equity(game), equityHistory: game.equityHistory })
    expect(Object.values(game.result!.contributions).every(Number.isFinite)).toBe(true)
    expect(settle(game)).toBe(game)
  })

  it.each([
    [2_000_000, 'legend'], [1_999_999.99, 'tycoon'], [800_000, 'tycoon'], [799_999.99, 'elite'],
    [300_000, 'elite'], [299_999.99, 'steady'], [140_000, 'steady'], [139_999.99, 'rookie'],
    [.01, 'rookie'], [0, 'bust'], [-.01, 'bust'],
  ])('终局 ¥%s 对应 %s', (net, ending) => expect(resolveEnding(net).id).toBe(ending))
})

describe('localStorage v2', () => {
  it('读写盘中进度、融资、持仓、情报和设置，续局保持随机序列一致', () => {
    const storage = memoryStorage()
    expect(loadArchive(storage)).toEqual(emptyArchive())
    let game = tick(buy(newGame(47), 'cn10y', 2))
    game = run(game, { type: 'borrow', amount: 1000 })
    game = visit(game, 'lin')
    const archive = recordGame({ ...emptyArchive(), muted: true, tutorial: true }, game)
    saveArchive(storage, archive)
    expect(JSON.parse(storage.getItem(SAVE_KEY)!).version).toBe(2)
    const loaded = loadArchive(storage)
    expect(loaded).toEqual(archive)
    expect(tick(loaded.game!)).toEqual(tick(game))
  })

  it('自动归档终局和成就，重复保存不会重复记录同一局', () => {
    const storage = memoryStorage()
    const game = settle({ ...newGame(19), week: 40, cash: 2_000_000 })
    const archive = recordGame(recordGame(emptyArchive(), game), game)
    saveArchive(storage, archive)
    expect(loadArchive(storage)).toEqual(archive)
    expect(archive.history).toEqual([game.result])
    expect(archive.medals).toEqual(expect.arrayContaining(['million', 'legend', 'debtfree']))
  })

  it('自动清理 v0.1 键，旧版误写到 v2、破损或受限存储时都能开新局', () => {
    const storage = memoryStorage()
    const oldKey = 'shanghaitan-1992-v1'
    storage.setItem(oldKey, JSON.stringify({ version: 1, archive: { game: { day: 12 }, history: [], medals: [] } }))
    expect(loadArchive(storage)).toEqual(emptyArchive())
    expect(storage.getItem(oldKey)).toBeNull()
    for (const badSave of ['{garbled', '{"version":1}', '{"version":2,"archive":{"game":{"day":12},"history":[],"medals":[]}}']) {
      storage.setItem(SAVE_KEY, badSave)
      expect(loadArchive(storage)).toEqual(emptyArchive())
    }
    const blocked = { getItem() { throw new Error('denied') }, setItem() { throw new Error('quota') } }
    expect(loadArchive(blocked)).toEqual(emptyArchive())
    expect(() => saveArchive(blocked, emptyArchive())).not.toThrow()
    saveArchive(storage, recordGame(emptyArchive(), newGame(6)))
    expect(loadArchive(storage).game).toEqual(newGame(6))
  })
})
