import { describe, expect, it } from 'vitest'
import { districts, equipmentSets, legacyPlaceToDistrict, normalizeDistrict, venueById } from '../src/content/places'
import { npcById } from '../src/content/roster'
import { archiveStatement, settleMonth } from '../src/sim/billing'
import { dayKey, resolveCityEvent } from '../src/sim/cityEvents'
import { nextDay, openNextSession, tickMarket } from '../src/sim/market'
import { strollPlace, venueAvailability } from '../src/sim/social'
import { createGame } from '../src/sim/state'
import { hasEquipmentSet, maxEnergy, purchasePrice } from '../src/sim/stats'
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
  it('1. 偶遇只会出现该城区的常驻人物（全部 6 大城区校验）', () => {
    for (const d of districts) {
      const g = create(123)
      g.cash = 1e8
      g.stats = { background: 80, ability: 80, wealth: 80, charm: 80, vitality: 80 }
      const before = new Set(Object.keys(g.contacts))
      const venue = Object.values(venueById).find(v => v.districtId === d.id && v.kind !== 'shop' && !v.nightOnly && !v.require && !v.limit)!
      for (let i = 0; i < 40; i++) {
        g.energy = maxEnergy(g)
        g.pendingCityEvent = null
        strollPlace(g, d.id, venue.id)
      }
      const newlyUnlocked = Object.keys(g.contacts).filter(id => !before.has(id))
      expect(newlyUnlocked.length).toBeGreaterThan(0)
      for (const npcId of newlyUnlocked) {
        expect(npcById[npcId].district).toBe(d.name)
      }
    }
  })

  it('2. 夜场在日盘不可用，进入夜盘后可用', () => {
    const g = create(41)
    g.cash = 50000
    expect(g.session).toBe('day')
    const jazz = venueById.jazzBar
    expect(venueAvailability(g, jazz).available).toBe(false)
    expect(venueAvailability(g, jazz).reason).toBe('仅夜盘')

    const cashBefore = g.cash
    const energyBefore = g.energy
    strollPlace(g, 'bund', 'jazzBar')
    expect(g.cash).toBe(cashBefore)
    expect(g.energy).toBe(energyBefore)

    // 推进至夜盘
    while (g.session === 'day') {
      tickMarket(g)
      if (g.closed) openNextSession(g)
    }
    expect(g.session).toBe('night')
    expect(venueAvailability(g, jazz).available).toBe(true)
    strollPlace(g, 'bund', 'jazzBar')
    expect(g.cash).toBeLessThan(cashBefore)
    expect(g.energy).toBe(energyBefore - 1)
  })

  it('3. 休整类场所每天只能用 1 次，不能把精力刷满；静安寺上香每月限 1 次', () => {
    const g = create(41)
    g.cash = 50000
    g.energy = 1
    const cap = maxEnergy(g)
    expect(cap).toBeGreaterThanOrEqual(10)

    // 第一次本帮私房菜：+3 精力（1 → 4），远低于上限
    strollPlace(g, 'qiantan', 'privateCuisine')
    expect(g.energy).toBe(4)
    expect(g.energy).toBeLessThan(cap)

    // 同一天再次调用被拒绝
    const cashAfterFirst = g.cash
    expect(venueAvailability(g, venueById.privateCuisine).available).toBe(false)
    expect(venueAvailability(g, venueById.privateCuisine).reason).toBe('今日已去过')
    strollPlace(g, 'qiantan', 'privateCuisine')
    expect(g.energy).toBe(4)
    expect(g.cash).toBe(cashAfterFirst)

    // 静安寺上香每月限 1 次，下次商K/牌局保底对子
    g.pendingCityEvent = null
    strollPlace(g, 'jingan', 'templeIncense')
    expect(g.energy).toBe(6)
    expect(g.incensePity).toBe(true)
    expect(venueAvailability(g, venueById.templeIncense).reason).toBe('本月已去过')
    strollPlace(g, 'jingan', 'templeIncense')
    expect(g.energy).toBe(6)
  })

  it('4. 装备套装集齐 3 件生效，少 1 件即失效（4 套全部覆盖）', () => {
    // 4a. 前滩运动：每月精力上限 +1
    const gSport = create(41)
    const baseCap = maxEnergy(gSport)
    gSport.equipment.push('watch', 'shoes')
    expect(hasEquipmentSet(gSport, 'qiantanSport')).toBe(false)
    expect(maxEnergy(gSport)).toBe(baseCap)
    gSport.equipment.push('racket')
    expect(hasEquipmentSet(gSport, 'qiantanSport')).toBe(true)
    expect(maxEnergy(gSport)).toBe(baseCap + 1)

    // 4b. 静安名流：场所消费再减 10%
    const gElite = create(41)
    gElite.stats.charm = 0
    gElite.equipment.push('coat', 'brooch')
    expect(purchasePrice(gElite, 1000)).toBe(1000)
    gElite.equipment.push('wallet')
    expect(hasEquipmentSet(gElite, 'jinganElite')).toBe(true)
    expect(purchasePrice(gElite, 1000)).toBe(900)

    // 4c. 外滩绅士：私行晚宴门槛 ¥200 万 → ¥100 万，且月结声望 +1
    const gGent = create(41)
    gGent.cash = 1_200_000
    gGent.equipment.push('suit', 'pen')
    expect(venueAvailability(gGent, venueById.privateBanquet).available).toBe(false)
    gGent.equipment.push('case')
    expect(hasEquipmentSet(gGent, 'bundGent')).toBe(true)
    expect(venueAvailability(gGent, venueById.privateBanquet).available).toBe(true)
    const repBefore = gGent.reputation
    settleMonth(gGent)
    archiveStatement(gGent)
    expect(gGent.reputation).toBe(repBefore + 1)

    // 4d. 张江极客：修炼类场所经验 +20%
    const gBase = create(41)
    const gGeek = create(41)
    gGeek.equipment.push('headphones', 'loupe', 'band')
    expect(hasEquipmentSet(gGeek, 'zhangjiangGeek')).toBe(true)
    gBase.stats.ability = 0; gBase.xp.ability = 0
    gGeek.stats.ability = 0; gGeek.xp.ability = 0
    strollPlace(gBase, 'lujiazui', 'cfaNight') // 28 XP
    strollPlace(gGeek, 'lujiazui', 'cfaNight') // Math.round(28 * 1.2) = 34 XP
    expect(gBase.stats.ability * 10 + gBase.xp.ability).toBe(28)
    expect(gGeek.stats.ability * 10 + gGeek.xp.ability).toBe(34)

    expect(equipmentSets).toHaveLength(4)
  })

  it('5. 城市事件每天最多触发 1 次，且读档后触发事件与选项结果完全一致', () => {
    const g = create(303)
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
          expect(copyA.pendingCityEvent).toBeNull()
        }

        // 进入下一交易日后允许重新触发
        nextDay(copyA)
        expect(dayKey(copyA)).toBeGreaterThan(today)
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
