import { equipmentSets, statKeys, type DistrictId, type EquipmentSetId, type FiveStats, type Stat, type Venue } from '../content/places'
import type { Npc } from '../content/roster'
import { origins } from '../content/origins'
import { hasPassive, assetById, type Game } from './model'
import { checkStatUnlocks, hasStatUnlock, vitalityCapBonus } from './statUnlocks'
import { netWorth } from './trading'
import { activeWeekendSpecial, districtFamiliarity, districtIdOfNpc } from './weekend'
export type { FiveStats }
export const zeroStats = (): FiveStats => ({ background: 0, ability: 0, wealth: 0, charm: 0, vitality: 0 })
export function hasEquipmentSet(g: Game, setId: EquipmentSetId): boolean {
  const set = equipmentSets.find(s => s.id === setId)
  return Boolean(set && set.items.every(id => g.equipment.includes(id)))
}
export function gain(g: Game, key: Stat, points: number) {
  g.stats[key] = Math.max(0, Math.min(100, g.stats[key] + points))
  if (g.stats[key] === 100) g.xp[key] = 0
  if (points > 0) checkStatUnlocks(g)
}
export const trainingMultiplier = (g: Game) => g.person.origin === 'prodigy' ? 2 : 1
export function train(g: Game, amounts: Partial<FiveStats>, extraMultiplier = 1) {
  for (const key of statKeys) {
    const raw = amounts[key]
    if (!raw) continue
    if (raw < 0) {
      const total = g.stats[key] * 10 + g.xp[key] + raw
      const clamped = Math.max(0, total)
      g.stats[key] = Math.floor(clamped / 10)
      g.xp[key] = clamped % 10
      continue
    }
    const xp = g.xp[key] + Math.round(raw * trainingMultiplier(g) * extraMultiplier)
    g.xp[key] = xp % 10
    gain(g, key, Math.floor(xp / 10))
  }
}
export const warningDays = (g: Game) => Math.floor(g.stats.background / 25)
export function maxEnergy(g: Game) {
  // T028：放宽基础精力上限，避免盘中频繁溢出打断看盘心流，方便留到盘后与周末集中社交
  const base = 10 + Math.floor(g.stats.vitality / 6)
  const tierBonus = vitalityCapBonus(g)
  const setBonus = hasEquipmentSet(g, 'qiantanSport') ? 1 : 0
  const runBonus = g.cityBuffs?.extraEnergyMonth === Math.floor(g.week / 4) ? 1 : 0
  return base + tierBonus + setBonus + runBonus
}
export const salaryMultiplier = (ability: number, months: number) => {
  const years = Math.min(5, Math.max(0, months) / 12)
  return Math.min(2, 1 + (ability / 100) * (0.40 + years * 0.04))
}
export function purchasePrice(g: Game, base: number, districtId?: DistrictId) {
  const charmFactor = 1 - g.stats.charm * .0025
  const charmTier75 = hasStatUnlock(g, 'charm', 75) ? .85 : 1
  const setFactor = hasEquipmentSet(g, 'jinganElite') ? .9 : 1
  const famFactor = districtId && districtFamiliarity(g, districtId).hasDiscount ? .9 : 1
  const wk = districtId ? activeWeekendSpecial(g, districtId) : null
  const weekendFactor = wk?.effect === 'shopDiscount30' ? .7 : wk?.effect === 'discount15AndArt' ? .85 : 1
  return Math.round(base * charmFactor * charmTier75 * setFactor * famFactor * weekendFactor)
}
export const feeFactor = (g: Game) => 1 - g.stats.charm * .003
export const swapCost = (g: Game) => Math.round(purchasePrice(g, 200) * (hasPassive(g, 'swapFee') ? .8 : 1))
export const financeFactor = (g: Game) => feeFactor(g) * (hasPassive(g, 'familyCredit') ? .65 : 1)
export const commission = (g: Game) => origins[g.person.origin].fee * feeFactor(g)
export const encounterChance = (g: Game) => .40 + g.stats.wealth * .0045 + (hasStatUnlock(g, 'wealth', 25) ? .05 : 0)
export function venueEncounterChance(g: Game, venue: Pick<Venue, 'encounterMul'>) {
  return Math.min(.95, encounterChance(g) * venue.encounterMul)
}
export function contactThreshold(g: Game, n: Npc, value: number) {
  if (n.tier === 'normal') return value
  const wealthFactor = 1 - g.stats.wealth * .005
  const goldUnlockFactor = n.tier === 'gold' && hasStatUnlock(g, 'wealth', 50) ? .8 : 1
  const milestoneFactor = (n.tier === 'gold' || n.tier === 'red') && g.unlockedMilestones?.includes(10_000_000) ? .8 : 1
  const famFactor = districtFamiliarity(g, districtIdOfNpc(n)).hasThresholdCut ? .85 : 1
  return Math.ceil(value * wealthFactor * goldUnlockFactor * milestoneFactor * famFactor)
}
export function eligible(g: Game, n: Npc) {
  return n.unlockReq.some(req => {
    if (statKeys.some(k => g.stats[k] < contactThreshold(g, n, req.stats?.[k] ?? 0))) return false
    if (req.netWorth && netWorth(g) < contactThreshold(g, n, req.netWorth)) return false
    if (req.holdings) {
      const count = Object.keys(g.positions).filter(id => assetById[id].sector === '绝版卡牌' ||
        (req.holdings === 'collectibles' && assetById[id].sector === '高端画作')).length
      if (count < (req.count ?? 1)) return false
    }
    const m = g.milestones
    return m.fiPeak >= contactThreshold(g, n, req.fixedIncomePeak ?? 0) && m.commodityTrades >= contactThreshold(g, n, req.commodityTrades ?? 0) &&
      m.foreignProfit >= contactThreshold(g, n, req.foreignProfit ?? 0) && m.techProfit >= contactThreshold(g, n, req.techProfit ?? 0)
  })
}
