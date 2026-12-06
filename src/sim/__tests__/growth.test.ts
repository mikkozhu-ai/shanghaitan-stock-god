import { describe, expect, it } from 'vitest'
import { growth, type TrainableStat } from '../../content/growth'
import { venueById } from '../../content/places'
import { backgroundParts, checkCircle, networkScore, refreshDerivedStats, wealthFor } from '../derivedStats'
import { sendMail } from '../mail'
import { maxCards } from '../model'
import { sequence } from '../rng'
import { strollPlace, venueAvailability } from '../social'
import { createGame } from '../state'
import { loadArchive, SAVE_KEY } from '../storage'
import { gain, recordExercise, startGrowthWeek, train, xpCost } from '../training'
import { trainAtVenue, venueDescription } from '../venueTraining'

const game = () => createGame({ origin: 'coder', avatar: 'coder_m', name: '林', age: 27 }, 41)
const read = (version: number, g: unknown) => loadArchive({
  getItem: k => k === SAVE_KEY ? JSON.stringify({ version, game: g }) : null, setItem() {}, removeItem() {},
}).game!

describe('修炼、疲劳与关口', () => {
  it('跨 25 顺向逐点扣经验，倒退时恢复上一段余量', () => {
    const g = game()
    g.stats.ability = 24
    train(g, { ability: xpCost(24) + xpCost(25) + 5 })
    expect([g.stats.ability, g.xp.ability]).toEqual([26, 5])
    train(g, { ability: -6 - xpCost(25) })
    expect([g.stats.ability, g.xp.ability]).toEqual([24, xpCost(24) - 1])
    train(g, { ability: -99999 })
    expect([g.stats.ability, g.xp.ability]).toEqual([0, 0])
  })

  it('神童先翻倍，按属性共用当周疲劳，负经验独立；预览等于实收', () => {
    const g = game()
    g.person.origin = 'prodigy'
    const cafe = venueById.antiqueMarket, night = venueById.cfaNight
    const expected = [20, Math.round(56 * .6), Math.round(20 * .3)]
    for (const [i,v] of [cafe, night, cafe].entries()) {
      expect(venueDescription(g,v)).toContain('能力经验 +' + expected[i])
      expect(trainAtVenue(g,v)).toContain('能力经验 +' + expected[i])
    }
    expect(g.weeklyTraining).toEqual({ ability: 3, charm: 0, vitality: 0 })
    expect(trainAtVenue(g, venueById.hackathon)).toContain('体力经验 -5')
    expect(g.weeklyTraining.vitality).toBe(0)
    g.week++; startGrowthWeek(g)
    expect(venueDescription(g,night)).toContain('能力经验 +56')
  })

  it('装备受限，夜校考试失败也收费，重考成功立即解锁且降级后仍可通过', () => {
    const g = game(), v = venueById.cfaNight
    g.phase = 'breakToNight'
    g.stats.ability = 49
    gain(g, 'ability', 3)
    expect([g.stats.ability,g.xp.ability]).toEqual([49,xpCost(49)])
    const seeds = [1, 0]
    for (const seed of seeds) {
      g.rng = seed
      const passed = sequence(seed).next() < growth.examChance
      const before = g.cash, energy = g.energy, cost = venueAvailability(g,v).price
      strollPlace(g,v.districtId,v.id)
      expect(g.cash).toBe(before - cost)
      expect(g.energy).toBe(energy - v.energy)
      expect(g.stats.ability).toBe(passed ? 50 : 49)
      g.pendingCityEvent = null
    }
    expect(g.gatesPassed).toContain('ability50')
    expect(g.unlockedStatTiers).toContain('ab_50')
    train(g, { ability: -2 }); train(g, { ability: 2 })
    expect(g.stats.ability).toBe(50)
  })

  it('八周运动、半马与九十六周各有条件，重复运动不叠周，断档归零', () => {
    const g = game(), run = venueById.halfMarathon
    g.stats.vitality = 49
    train(g, { vitality: 9999 })
    for (let week = 0; week < 8; week++) {
      g.week = week; startGrowthWeek(g); recordExercise(g); recordExercise(g); refreshDerivedStats(g)
      expect(g.exerciseWeeks).toBe(week + 1)
    }
    expect(g.stats.vitality).toBe(50)
    train(g, { vitality: 99999 })
    expect(g.stats.vitality).toBe(74)
    expect(venueAvailability(g,run).available).toBe(false)
    g.week=12; g.phase = 'weekend'
    g.stats.vitality = 59
    expect(venueAvailability(g,run).available).toBe(false)
    g.stats.vitality = 74
    strollPlace(g,run.districtId,run.id)
    expect(g.stats.vitality).toBe(75)
    expect(venueAvailability(g,run).available).toBe(false)
    g.week += 2; startGrowthWeek(g)
    expect(g.exerciseWeeks).toBe(0)
    train(g, { vitality: 99999 })
    expect(g.stats.vitality).toBe(99)
    for (let w=0; w<96; w++) { g.week++; startGrowthWeek(g); recordExercise(g) }
    refreshDerivedStats(g)
    expect(g.stats.vitality).toBe(100)
  })

  it('交友、委托、战绩和预判各自打开对应的坎', () => {
    const g = game()
    const waitFor = (key: TrainableStat, value: number, event: () => void) => {
      g.stats[key] = value; train(g,{ [key]: 99999 })
      expect(g.stats[key]).toBe(value)
      event(); refreshDerivedStats(g)
      expect(g.stats[key]).toBe(value+1)
      expect(g.gatesPassed).toContain(key + (value+1))
    }
    waitFor('charm',49,() => Object.assign(g.contacts,{n01:3,n02:4,n03:3}))
    waitFor('charm',74,() => { g.completedCommissions = 10 })
    waitFor('charm',99,() => { g.contacts.g01 = 5 })
    waitFor('ability',74,() => { g.winningYears = 1 })
    waitFor('ability',99,() => { g.predictionHits = 20 })
  })
})

it('五个财力锚点、对数中点与边界；人脉按班底席位计分', () => {
  for (const [worth, score] of growth.wealthAnchors) expect(wealthFor(worth)).toBe(score)
  expect(wealthFor(Math.sqrt(1e5 * 1e6))).toBe(27)
  expect([wealthFor(-1),wealthFor(1e12)]).toEqual([0,100])
  const g = game()
  g.contacts = { n01: 5, b01: 2, p01: 3, g01: 4, r01: 1 }
  g.crew = ['g01','p01','r01']
  expect(networkScore(g.contacts, 3)).toBe(20)
  g.reputation = 25; g.equipment = ['suit','wallet']; g.cash = 1e6
  refreshDerivedStats(g)
  expect(backgroundParts(g)).toEqual({ origin:12, network:20, reputation:6.25 })
  expect([g.stats.background,g.stats.wealth]).toEqual([38,40])
  checkCircle(g)
  expect(g.circle).toBe(1)
  g.cash = 1e8; g.reputation = 85; checkCircle(g)
  g.cash = -1; g.reputation = 0; checkCircle(g)
  expect(g.stats.wealth).toBe(0)
  expect(maxCards(g)).toBe(4)
  expect(g.circle).toBe(4)
  expect(g.news.filter(n => n.text.includes('圈层晋升'))).toHaveLength(2)
})

it('v2 按净资产与声望迁移，保留解锁和已有属性，v3 重读不重置进度', () => {
  const g = game()
  Object.assign(g.stats, { ability: 76, charm: 50, vitality: 49, wealth: 80, background: 99 })
  g.xp.vitality = 9999; g.cash = 600000; g.reputation = 25
  g.unlockedStatTiers = ['wl_75']; g.energy = 28
  sendMail(g, { category: 'npc', npcId: 'n01',
    title: '旧信', body: '待回复', bondStoryKey: 'n01:3',
    choices: [{ id: 'low', label: '低调行事（背景 +8）', effect: 'bond', value: 0 }] })
  const restored = read(2,g)
  expect(restored.inbox.at(-1)?.choices?.[0].label).toBe('低调行事（声望 +1）')
  expect(restored.circle).toBe(1)
  expect(restored.gatesPassed).toEqual(['ability50','ability75','charm50'])
  expect([restored.stats.ability, restored.stats.charm, restored.stats.vitality]).toEqual([76,50,49])
  expect(restored.xp.vitality).toBe(xpCost(49))
  expect(restored.stats.wealth).toBe(wealthFor(600000))
  expect(restored.stats.background).toBe(19)
  expect(restored.unlockedStatTiers).toContain('wl_75')
  expect(restored.weeklyTraining).toEqual({ability:0,charm:0,vitality:0})
  restored.predictionHits=7; restored.exerciseWeeks=3; restored.weeklyTraining.charm=2
  expect(read(3,restored)).toEqual(restored)
})
