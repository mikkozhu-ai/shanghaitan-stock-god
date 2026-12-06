import { xpCost } from '../src/sim/training'
import { describe, expect, it } from 'vitest'
import { districts, equipment, legacyPlaceToDistrict, normalizeDistrict, venueById } from '../src/content/places'
import { whoIsAt } from '../src/sim/introductions'
import { equip } from '../src/sim/outingClock'
import { archiveStatement, settleMonth } from '../src/sim/billing'
import { dayKey, resolveCityEvent } from '../src/sim/cityEvents'
import { tickMarket } from '../src/sim/market'
import { strollPlace, venueAvailability } from '../src/sim/social'
import { createGame } from '../src/sim/state'
import { maxEnergy, purchasePrice } from '../src/sim/stats'
import { loadArchive, saveArchive, SAVE_KEY, type StoragePort } from '../src/sim/storage'

const create = (seed = 41) => createGame({ origin: 'coder', avatar: 'coder_m', name: '林澄', age: 29 }, seed)

function memoryStore(): StoragePort {
  const map = new Map<string, string>()
  return {
    getItem: k => map.get(k) ?? null,
    setItem: (k, v) => { map.set(k, v) },
    removeItem: k => { map.delete(k) },
  }
}

describe('T024 底部主公台与逛逛重做验收（§8）', () => {
  it('1. 固定出没点属于常驻城区（全部 6 大城区校验）', () => {
    for (const d of districts) {
      const g = create(123)
      g.cash = 1e8
      g.stats = { background: 80, ability: 80, wealth: 80, charm: 80, vitality: 80 }
      g.phase='weekend'
      const people=Object.values(venueById).filter(v=>v.districtId===d.id).flatMap(v=>whoIsAt(g,v.id))
      expect(people.length).toBeGreaterThan(0)
      expect(people.every(n=>n.district===d.name)).toBe(true)
    }
  })

  it('2. 盘中不可用，日盘收盘后且圈层够才可去爵士吧', () => {
    const g = create(41)
    g.cash = 50000
    expect(g.session).toBe('day')
    const jazz = venueById.jazzBar
    expect(venueAvailability(g, jazz).available).toBe(false)
    expect(venueAvailability(g, jazz).reason).toBe('盘中不能出门，收盘后再去')

    const cashBefore = g.cash
    const energyBefore = g.energy
    strollPlace(g, 'bund', 'jazzBar')
    expect(g.cash).toBe(cashBefore)
    expect(g.energy).toBe(energyBefore)

    while (!g.closed) tickMarket(g)
    expect(venueAvailability(g,jazz).available).toBe(false)
    g.circle=1
    expect(venueAvailability(g, jazz).available).toBe(true)
    strollPlace(g, 'bund', 'jazzBar')
    expect(g.cash).toBeLessThan(cashBefore)
    expect(g.energy).toBe(energyBefore - 1)
  })

  it('3. 休整类场所每周只能用 1 次，不能把精力刷满；静安寺上香每月限 1 次', () => {
    const g = create(41)
    g.cash = 50000
    g.phase="weekend"; g.circle=1
    g.energy = 1
    const cap = maxEnergy(g)
    expect(cap).toBeGreaterThanOrEqual(10)

    // 第一次本帮私房菜：+3 精力（1 → 4），远低于上限
    strollPlace(g, 'qiantan', 'privateCuisine')
    expect(g.energy).toBe(3)
    expect(g.energy).toBeLessThan(cap)

    // 同一天再次调用被拒绝
    const cashAfterFirst = g.cash
    expect(venueAvailability(g, venueById.privateCuisine).available).toBe(false)
    expect(venueAvailability(g, venueById.privateCuisine).reason).toBe('本周已去过')
    strollPlace(g, 'qiantan', 'privateCuisine')
    expect(g.energy).toBe(3)
    expect(g.cash).toBe(cashAfterFirst)

    // 静安寺上香每月限 1 次，下次商K/牌局保底对子
    g.pendingCityEvent = null
    strollPlace(g, 'jingan', 'templeIncense')
    expect(g.energy).toBe(5)
    expect(g.incensePity).toBe(true)
    expect(venueAvailability(g, venueById.templeIncense).reason).toBe('本月已去过')
    strollPlace(g, 'jingan', 'templeIncense')
    expect(g.energy).toBe(5)
  })

  it('4. 三栏穿戴生效，旧四套装备按单件场合产生效果', () => {
    const g=create(); g.phase='breakToNight'; g.stats.charm=0
    g.equipment=equipment.map(e=>e.id)
    const cap=maxEnergy(g)
    equip(g,'shoes'); equip(g,'watch'); equip(g,'racket')
    expect(maxEnergy(g)).toBe(cap)
    expect(purchasePrice(g,1000)).toBe(1000)
    equip(g,'wallet'); expect(purchasePrice(g,1000)).toBe(900)
    equip(g,'suit'); equip(g,'pen'); equip(g,'case')
    expect(venueAvailability(g,venueById.privateBanquet).available).toBe(false)
    g.cash=-10000; const rep=g.reputation; settleMonth(g); archiveStatement(g)
    expect(g.reputation).toBe(rep-2)
    g.cash=10000; g.stats.ability=0; g.xp.ability=0
    equip(g,'headphones'); strollPlace(g,'lujiazui','cfaNight')
    expect(g.stats.ability*xpCost(0)+g.xp.ability).toBe(34)
    expect(Object.keys(g.outing.worn)).toHaveLength(3)
  })

  it('5. 同一城市事件只触发一次，且读档后触发事件与选项结果完全一致', () => {
    const g = create(303)
    g.phase="breakToDay"; g.tick=31; g.session="night"; g.closed=true
    g.cash = 100000
    let triggered = false
    for (let i = 0; i < 40 && !triggered; i++) {
      g.energy = maxEnergy(g)
      // 模拟在触发前先存档，检验读档复现
      const store = memoryStore()
      saveArchive(store, { game: g, history: [], crt: false })
      strollPlace(g, 'lujiazui', 'coffee')
      if (g.pendingCityEvent) {
        triggered = true
        const firstEvent = { ...g.pendingCityEvent }
        const today = dayKey(g)

        // 读档重做同一逛逛动作，必须触发一模一样的事件
        const reloaded = loadArchive(store).game!
        strollPlace(reloaded, 'lujiazui', 'coffee')
        expect(reloaded.pendingCityEvent).toEqual(firstEvent)

        // 对同一事件做相同选择，两份存档结果必须完全一致
        const choiceId = 'return'
        // 统一选第一个选项以适配任意抽到的事件
        const storeEvt = memoryStore()
        saveArchive(storeEvt, { game: g, history: [], crt: false })
        const copyA = loadArchive(storeEvt).game!
        const copyB = loadArchive(storeEvt).game!
        const firstChoice = ['return', 'eavesdrop', 'decline'].find(id => {
          const before = copyA.noticeId
          resolveCityEvent(copyA, id)
          return copyA.noticeId !== before
        })!
        resolveCityEvent(copyB, firstChoice)
        expect(copyA.notice).toBe(copyB.notice)
        expect(copyA.cash).toBe(copyB.cash)
        expect(copyA.reputation).toBe(copyB.reputation)
        expect(copyA.pendingCityEvent).toBeNull()

        // 同一天再次逛逛不再触发第二个城市事件
        expect(copyA.venueLog.cityEventDay).toBe(today)
        for (let k = 0; k < 25; k++) {
          copyA.energy = maxEnergy(copyA)
          strollPlace(copyA, 'lujiazui', 'coffee')
          expect(copyA.pendingCityEvent?.eventId).not.toBe(firstEvent.eventId)
          copyA.pendingCityEvent=null
        }
        void choiceId
      }
    }
    expect(triggered).toBe(true)
  })

  it('6. 旧存档的地点 id（mall/school/tea/cafe/gallery/gym）能正确迁移到六大城区', () => {
    expect(normalizeDistrict('mall')).toBe('jingan')
    expect(normalizeDistrict('school')).toBe('zhangjiang')
    expect(normalizeDistrict('tea')).toBe('bund')
    expect(normalizeDistrict('cafe')).toBe('lujiazui')
    expect(normalizeDistrict('gallery')).toBe('wutong')
    expect(normalizeDistrict('gym')).toBe('qiantan')
    expect(Object.keys(legacyPlaceToDistrict)).toHaveLength(6)

    // 模拟旧存档：无 venueLog/pendingCityEvent/pendingInvestments/cityBuffs，且含旧地点 id
    const base = create(55)
    const raw = JSON.stringify({
      version: 2,
      game: {
        ...base,
        venueLog: undefined,
        pendingCityEvent: { eventId: 'bund_wallet', districtId: 'tea', dayKey: 0 },
        pendingInvestments: undefined,
        cityBuffs: undefined,
      },
      history: [],
      crt: false,
    })
    const restored = loadArchive({ getItem: k => (k === SAVE_KEY ? raw : null), setItem() {}, removeItem() {} }).game!
    expect(restored).not.toBeNull()
    expect(restored.venueLog).toEqual({ daily: {}, monthly: {}, strollCount: 0 })
    expect(restored.pendingCityEvent?.districtId).toBe('bund')
    expect(restored.pendingInvestments).toEqual([])
    expect(restored.cityBuffs).toEqual({})
  })
})
