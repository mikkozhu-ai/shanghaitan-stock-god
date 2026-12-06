import { lifeTerms } from './lifeLine'
import { outingRules } from '../content/outing'
import { passiveAmount } from './model'
import { growth } from '../content/growth'
import { statKeys, type DistrictId, type FiveStats } from '../content/places'
import type { Npc } from '../content/roster'
import { origins } from '../content/origins'
import { assetById, type Game } from './model'
import { hasStatUnlock, vitalityCapBonus } from './statUnlocks'
import { netWorth } from './trading'
export type { FiveStats }
export const zeroStats = (): FiveStats => ({ background: 0, ability: 0, wealth: 0, charm: 0, vitality: 0 })
export { gain, train, trainingMultiplier } from './training'
export const warningDays = (g: Game) => Math.max(Math.floor(g.stats.background / 25),
  hasStatUnlock(g, 'background', 75) ? 3 : hasStatUnlock(g, 'background', 25) ? 1 : 0)
export function maxEnergy(g: Game) {
  const base = growth.energyBase + Math.floor(g.stats.vitality / growth.vitalityPerEnergy)
  const tierBonus = vitalityCapBonus(g)
  const runBonus = g.cityBuffs?.extraEnergyMonth === Math.floor(g.week / 4) ? growth.runningBuffEnergy : 0
  return Math.max(1, base + tierBonus + runBonus + lifeTerms(g).capacity)
}
export const salaryMultiplier = (ability: number, months: number) => {
  const years = Math.min(growth.salary.years, Math.max(0, months) / 12)
  return Math.min(growth.salary.cap, 1 + (ability / 100) * (growth.salary.base + years * growth.salary.annual))
}
export function purchasePrice(g: Game, base: number, _districtId?: DistrictId) {
  const charmFactor = 1 - g.stats.charm * .0025
  const charmTier75 = hasStatUnlock(g, 'charm', 75) ? .85 : 1
  return Math.round(base * charmFactor * charmTier75 * (g.outing.worn.carry === 'wallet' ? outingRules.wallet : 1))
}
export const feeFactor = (g: Game) => 1 - g.stats.charm * .003
export const swapCost = (g: Game) => Math.round(purchasePrice(g, 200) * (1 - passiveAmount(g, 'swapFee')))
export const financeFactor = (g: Game) => feeFactor(g) * (1 - passiveAmount(g, 'familyCredit'))
export const commission = (g: Game) => origins[g.person.origin].fee * feeFactor(g)
export function contactThreshold(g: Game, n: Npc, value: number) {
  if (n.tier === 'normal') return value
  const wealthFactor = 1 - g.stats.wealth * .005
  const goldUnlockFactor = n.tier === 'gold' && hasStatUnlock(g, 'wealth', 50) ? .8 : 1
  const milestoneFactor = (n.tier === 'gold' || n.tier === 'red') && g.unlockedMilestones?.includes(10_000_000) ? .8 : 1
  return Math.ceil(value * wealthFactor * goldUnlockFactor * milestoneFactor)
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
