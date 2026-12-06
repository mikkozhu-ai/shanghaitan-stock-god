import { describe, expect, it } from 'vitest'
import { checkCircle } from '../src/sim/derivedStats'
import { equipment, venueById } from '../src/content/places'
import { projectBill, settleMonth, sideHustlePay } from '../src/sim/billing'
import { cardLiquidityScale, cardNotionalCap } from '../src/sim/cardEffects'
import { accuracyFor } from '../src/sim/intel/rumor'
import { startKtvSession } from '../src/sim/minigameFlow'
import { venueAvailability } from '../src/sim/social'
import { createGame, reduceGame } from '../src/sim/state'
import { maxEnergy } from '../src/sim/stats'
import { quoteOrder, trade } from '../src/sim/trading'

const makeGame = (seed = 2028) => createGame({ name: '沪上客', origin: 'coder', avatar: 'coder_m', age: 27 }, seed)

describe('T028 圈层跃迁、现金流软约束与月度应急兼职', () => {
  it('资产与声望达标后晋升圈层，薪资与开销不附加圈层津贴', () => {
    const g = makeGame(1)
    const baseBill = projectBill(g)
    expect(baseBill.circleTitle).toBe('散户厅')
    g.cash = 20_000_000
    g.reputation = 64
    checkCircle(g)
    expect(g.circle).toBe(2)
    g.reputation++
    checkCircle(g)
    const promotedBill = projectBill(g)
    expect(promotedBill.circleTitle).toBe('私董会')
    expect(promotedBill.salary).toBe(baseBill.salary)
    expect(promotedBill.living).toBe(baseBill.living)
    expect(cardNotionalCap(g, 200_000)).toBe(1_600_000)
  })

  it('现金透支触发 2% 信用息、负债限制高阶场合与商K，且月报应急兼职每期可选 1 次回血', () => {
    let g = makeGame(2)
    g.cash = -20_000
    g.energy = 10

    g.phase='breakToNight'; g.circle=2
    // 已获圈层准入的玩家仍须付得起入场费
    expect(venueAvailability(g, venueById.privateBanquet).available).toBe(false)
    expect(venueAvailability(g, venueById.privateBanquet).reason).toContain('现金不足')
    expect(startKtvSession(g, 'normal')).toBe(false)

    // 月结计收 2% 信用透支息
    settleMonth(g)
    expect(g.pendingStatement).not.toBeNull()
    expect(g.pendingStatement!.overdraftInterest).toBe(400)

    // 在月度结算单执行一次商K兼职回血
    const pay = sideHustlePay(g, 'ktvPartTime')
    const cashBefore = g.cash
    g = reduceGame(g, { type: 'SIDE_HUSTLE', hustleId: 'ktvPartTime' })
    expect(g.cash).toBe(cashBefore + pay)
    expect(g.sideHustleMonth).toBe(g.pendingStatement!.month)

    // 同一结算单不能重复兼职刷钱
    const cashAfterFirst = g.cash
    g = reduceGame(g, { type: 'SIDE_HUSTLE', hustleId: 'delivery' })
    expect(g.cash).toBe(cashAfterFirst)
  })
})

describe('T028 道具卡体量衰减、额度封顶、人物情报含金量与装备立绘', () => {
  it('小资金吃满 100% 道具卡效力，亿级资金受盘子流动性衰减且高阶卡带圈层封顶', () => {
    const small = makeGame(3)
    expect(cardLiquidityScale(small, 'cn1')).toBe(1)
    const baseCap = cardNotionalCap(small, 200_000)
    expect(baseCap).toBe(200_000)

    const whale = makeGame(3)
    whale.cash = 100_000_000
    expect(cardLiquidityScale(whale, 'cn1')).toBeLessThanOrEqual(0.32)

    // 亿级资金打联合举牌，受流动性衰减，涨幅显著低于 35%
    const pBefore = whale.quotes.cn1.price
    whale.inventory = ['takeover']
    const after = reduceGame(whale, { type: 'item', slot: 0, id: 'cn1', direction: 1 })
    const pct = after.quotes.cn1.price / pBefore - 1
    expect(pct).toBeGreaterThan(0.08)
    expect(pct).toBeLessThan(0.15)

    // 内幕全知仅把 6 只核心异动写入情报簿，不刷屏覆盖人脉情报
    const scanGame = makeGame(4)
    scanGame.inventory = ['omniscient']
    const scanned = reduceGame(scanGame, { type: 'item', slot: 0, id: 'cn1' })
    expect(Object.keys(scanned.insights)).toHaveLength(52)
    expect(scanned.signals.filter(s => s.source === 'card')).toHaveLength(6)
  })

  it('高亲密高品阶人物情报准确率显著抬升，精力上限更宽松，且 12 件装备均有立绘路径', () => {
    expect(accuracyFor('purple', 3, 'rumor')).toBeGreaterThanOrEqual(0.9)
    expect(accuracyFor('red', 2, 'fundamental')).toBeGreaterThanOrEqual(0.98)

    const g = makeGame(5)
    expect(maxEnergy(g)).toBe(14)

    expect(equipment).toHaveLength(12)
    for (const item of equipment) {
      expect(item.art).toBe(`./art/gear/${item.id}.png`)
    }
  })

  it('连续两月负债透支自动小额变现流动持仓填坑，不直接判死刑', () => {
    const g = makeGame(6)
    g.cash = 100_000
    expect(trade(g, 'cn1', 'long', 1, 0.5)).toBe(true)
    g.cash = -30_000
    g.debtMonths = 1
    settleMonth(g)
    expect(g.ended).toBe(false)
    expect(g.pendingStatement?.forcedLiquidation).toBeGreaterThan(0)
  })

  it('大资金滑点与单标的持仓上限：小单零冲击，千万级单标截断并叠加盘口滑点', () => {
    const small = makeGame(7)
    small.cash = 200_000
    const qSmall = quoteOrder(small, 'cn5', 'long', 1, 1)
    expect(qSmall.impactRate).toBe(0)
    expect(qSmall.capped).toBe(false)

    const whale = makeGame(7)
    whale.cash = 50_000_000
    const qWhale = quoteOrder(whale, 'cn5', 'long', 1, 1)
    expect(qWhale.capped).toBe(true)
    expect(qWhale.positionCap).toBe(8_000_000)
    expect(qWhale.cost).toBeLessThanOrEqual(8_000_000)
    expect(qWhale.impactRate).toBeGreaterThan(0.02)

    expect(trade(whale, 'cn5', 'long', 1, 1)).toBe(true)
    // 满仓后再买同标的会被持仓上限挡住
    expect(trade(whale, 'cn5', 'long', 1, 0.25)).toBe(false)
    expect(whale.notice).toContain('持仓上限')

    // 主权国债容量远大于高波中小盘，允许更大配置
    const qBond = quoteOrder(whale, 'fi2', 'long', 1, 1)
    expect(qBond.positionCap).toBe(50_000_000)
    expect(qBond.impactRate).toBeLessThan(qWhale.impactRate)
  })
})
