import { statKeys, type FiveStats, type Stat } from '../content/places'
import type { Npc } from '../content/roster'
import { origins } from '../content/origins'
import { hasPassive, assetById, type Game } from './model'
import { netWorth } from './trading'
export type { FiveStats }
export const zeroStats = (): FiveStats => ({ background: 0, ability: 0, wealth: 0, charm: 0, vitality: 0 })
export function gain(g: Game, key: Stat, points: number) {
  g.stats[key] = Math.max(0, Math.min(100, g.stats[key] + points))
  if (g.stats[key] === 100) g.xp[key] = 0
}
export function train(g: Game, amounts: Partial<FiveStats>) {
  for (const key of statKeys) {
    const xp = g.xp[key] + (amounts[key] ?? 0)
    g.xp[key] = xp % 10
    gain(g, key, Math.floor(xp / 10))
  }
}
export const maxEnergy = (g: Game) => 10 + Math.floor(g.stats.vitality / 10) + (hasPassive(g, 'energyCap') ? 1 : 0)
export const swapCost = (g: Game) => Math.round(200 * (1 - g.stats.charm / 250) * (hasPassive(g, 'swapFee') ? .8 : 1))
export const financeFactor = (g: Game) => (1 - g.stats.background / 250) * (hasPassive(g, 'familyCredit') ? .65 : 1)
export const commission = (g: Game) => origins[g.person.origin].fee * (1 - g.stats.ability / 350)
export const encounterChance = (g: Game) => .40 + (g.stats.charm + g.stats.background) / 400
export const clueChance = (g: Game) => .5 + (g.stats.ability + g.stats.charm) / 420
export function eligible(g: Game, n: Npc) {
  return n.unlockReq.some(req => {
    if (statKeys.some(k => g.stats[k] < (req.stats?.[k] ?? 0))) return false
    if (req.netWorth && netWorth(g) < req.netWorth) return false
    if (req.holdings) {
      const count = Object.keys(g.positions).filter(id => assetById[id].sector === '绝版卡牌' ||
        (req.holdings === 'collectibles' && assetById[id].sector === '高端画作')).length
      if (count < (req.count ?? 1)) return false
    }
    const m = g.milestones
    return m.fiPeak >= (req.fixedIncomePeak ?? 0) && m.commodityTrades >= (req.commodityTrades ?? 0) &&
      m.foreignProfit >= (req.foreignProfit ?? 0) && m.techProfit >= (req.techProfit ?? 0)
  })
}
