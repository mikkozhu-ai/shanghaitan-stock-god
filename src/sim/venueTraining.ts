import { outingRules } from '../content/outing'
import { growth, trainableStats, type TrainableStat } from '../content/growth'
import type { Venue } from '../content/places'
import type { Game } from './model'
import { sequence } from './rng'
import { checkStatUnlocks } from './statUnlocks'
import { addXp, checkGrowthGates, gateId, recordExercise, trainingMultiplier, xpCost } from './training'

export function examReady(g: Game) {
  const target = growth.gates[0]
  return g.stats.ability === target - 1 && g.xp.ability >= xpCost(target - 1) && !g.gatesPassed.includes(gateId('ability', target))
}

function discountedXp(g: Game, v: Venue) {
  const amounts: Partial<Record<TrainableStat, number>> = {}
  for (const key of trainableStats) {
    const raw = v.xp[key]
    if (!raw) continue
    const multiplier = trainingMultiplier(g) * (key === 'ability' && g.outing.worn.carry === 'headphones' ? outingRules.headphones : 1)
      * (key === 'vitality' && v.exercise && g.outing.worn.clothing === 'shoes' ? outingRules.shoes : 1)
    const fatigue = g.weeklyTraining[key] === 1 && g.outing.worn.accessory === 'band' ? outingRules.band : growth.fatigue[Math.min(g.weeklyTraining[key], growth.fatigue.length - 1)]
    amounts[key] = raw < 0 ? raw : Math.round(raw * multiplier * fatigue)
  }
  return amounts
}

export function venueXp(g: Game, v: Venue) {
  const amounts = discountedXp(g, v)
  // 预览沿用结算的上限与过坎逻辑，保留原档的经验、运动记录与随机流。
  const preview = { ...g, stats: { ...g.stats }, xp: { ...g.xp }, gatesPassed: [...g.gatesPassed] }
  if (v.exercise) recordExercise(preview)
  if (v.id === 'halfMarathon') preview.visitedVenues = [...(g.visitedVenues ?? []), v.id]
  for (const key of trainableStats) {
    if (amounts[key] !== undefined) amounts[key] = addXp(preview, key, amounts[key]!)
  }
  return amounts
}

const names = { ability: '能力', charm: '魅力', vitality: '体力' }
function xpText(amounts: Partial<Record<TrainableStat, number>>) {
  return trainableStats.filter(k => amounts[k] !== undefined).map(k => names[k] + '经验 ' + (amounts[k]! >= 0 ? '+' : '') + amounts[k]).join(' · ')
}

export function venueDescription(g: Game, v: Venue) {
  if (v.id === 'cfaNight' && examReady(g)) return '夜校结业考 · 通过率 ' + Math.round(growth.examChance * 100) + '%'
  return [xpText(venueXp(g, v)), v.effectDesc].filter(Boolean).join(' · ')
}

export function trainAtVenue(g: Game, v: Venue) {
  if (v.exercise) recordExercise(g)
  if (v.id === 'cfaNight' && examReady(g)) {
    const rng = sequence(g.rng)
    const passed = rng.next() < growth.examChance
    g.rng = rng.state
    if (!passed) return '结业考未通过，可再考'
    g.gatesPassed.push(gateId('ability', growth.gates[0]))
    addXp(g, 'ability', 0)
    checkStatUnlocks(g)
    return '通过夜校结业考'
  }
  const amounts = discountedXp(g, v)
  for (const key of trainableStats) {
    if (amounts[key] === undefined) continue
    amounts[key] = addXp(g, key, amounts[key]!)
    if ((v.xp[key] ?? 0) > 0) g.weeklyTraining[key]++
  }
  checkGrowthGates(g)
  checkStatUnlocks(g)
  return xpText(amounts)
}
