import { maxEnergy } from './stats'
import { growth, trainableStats, type TrainableStat } from '../content/growth'
import type { FiveStats } from '../content/places'
import { npcById } from '../content/roster'
import type { Game } from './model'
import { checkStatUnlocks } from './statUnlocks'

export const trainingMultiplier = (g: Game) => g.person.origin === 'prodigy' ? growth.prodigyMultiplier : 1
const costBands = [...growth.costs].reverse()
export const xpCost = (value: number) => costBands.find(b => value >= b.from)!.xp
export const gateId = (key: TrainableStat, target: number) => key + target
export function gateProgress(g: Game, key: TrainableStat) {
  const target = g.stats[key] + 1
  if (!growth.gates.some(n => n === target) || g.gatesPassed.includes(gateId(key, target))) return
  const [first, second] = growth.gates
  if (key === 'ability') {
    if (target === first) return { label: '夜校结业考', count: 0, need: 1 }
    if (target === second) return { label: '全年投资盈利并跑赢内股', count: g.winningYears, need: growth.winningYears }
    return { label: '预判成功', count: g.predictionHits, need: growth.predictionHits }
  }
  if (key === 'charm') {
    if (target === first) return { label: '亲密 Lv.' + growth.friendLevel + ' 的熟人', count: Object.values(g.contacts).filter(lv => lv >= growth.friendLevel).length, need: growth.friends }
    if (target === second) return { label: '办成委托', count: g.completedCommissions ?? 0, need: growth.commissions }
    const close = Object.entries(g.contacts).some(([id, lv]) => lv >= growth.closeFriendLevel && ['gold','red'].includes(npcById[id]?.tier))
    return { label: '金卡或红卡生死之交', count: Number(close), need: 1 }
  }
  if (target === second) return { label: '滨江半程马拉松', count: Number(g.visitedVenues?.includes('halfMarathon')), need: 1 }
  return { label: '连续运动周数', count: g.exerciseWeeks, need: target === first ? growth.exerciseWeeks : growth.enduranceWeeks }
}

function canAdvance(g: Game, key: TrainableStat) {
  const gate = gateProgress(g, key)
  if (!gate) return true
  if (gate.count < gate.need) return false
  g.gatesPassed.push(gateId(key, g.stats[key] + 1))
  return true
}

export function addXp(g: Game, key: TrainableStat, delta: number) {
  let value = g.stats[key], xp = g.xp[key] + delta
  let unused = 0
  while (xp < 0 && value > 0) xp += xpCost(--value)
  while (value < 100 && xp >= xpCost(value)) {
    if (!canAdvance(g, key)) {
      unused = xp - xpCost(value)
      xp = xpCost(value)
      break
    }
    xp -= xpCost(value)
    g.stats[key] = ++value
  }
  const lostVitality = key === 'vitality' && value < g.stats[key]
  g.stats[key] = value
  if (lostVitality) g.energy = Math.min(g.energy, maxEnergy(g))
  g.xp[key] = value === 100 ? 0 : Math.max(0, xp)
  return delta - unused - (xp - g.xp[key])
}

export function checkGrowthGates(g: Game) {
  for (const key of trainableStats) {
    if (g.xp[key] >= xpCost(g.stats[key])) addXp(g, key, 0)
  }
}

export function gain(g: Game, key: keyof FiveStats, points: number) {
  if (key === 'wealth' || key === 'background' || points <= 0) return
  for (let i = 0; i < points && g.stats[key] < 100; i++) {
    if (!canAdvance(g, key)) { g.xp[key] = xpCost(g.stats[key]); break }
    g.stats[key]++
  }
  if (g.stats[key] === 100) g.xp[key] = 0
  checkStatUnlocks(g)
}

export function train(g: Game, amounts: Partial<FiveStats>) {
  const earned: Partial<FiveStats> = {}
  for (const key of trainableStats) {
    const raw = amounts[key]
    if (raw) earned[key] = addXp(g, key, raw > 0 ? Math.round(raw * trainingMultiplier(g)) : raw)
  }
  checkStatUnlocks(g)
  return earned
}

export function startGrowthWeek(g: Game) {
  g.weeklyTraining = { ability: 0, charm: 0, vitality: 0 }
  if (g.lastExerciseWeek < g.week - 1) g.exerciseWeeks = 0
}

export function recordExercise(g: Game) {
  if (g.lastExerciseWeek === g.week) return
  g.exerciseWeeks = g.lastExerciseWeek === g.week - 1 ? g.exerciseWeeks + 1 : 1
  g.lastExerciseWeek = g.week
}
