import { RECYCLE_CASH_BY_TIER } from '../content/cards'
import { applyCard } from './cardEffects'
import { earn } from './mail'
import { assetById, itemById, report, type Game } from './model'

export function useItem(g: Game, slot: number, id: string, direction: 1 | -1 = 1) {
  const key = g.inventory[slot], a = assetById[id]
  if (g.ended || !key || !a) return
  const result = applyCard(g, key, a, direction)
  if (result === false) return
  g.inventory.splice(slot, 1)
  report(g, itemById[key].name + ' · ' + (typeof result === 'string' ? result : itemById[key].shortDesc))
}
export const recycleCash = (id: Game['inventory'][number]) => RECYCLE_CASH_BY_TIER[itemById[id].tier]
export function discardCard(g: Game, slot: number) {
  const key = g.inventory[slot]
  if (!key) return
  g.inventory.splice(slot, 1)
  const cash = recycle(g, key)
  report(g, `已回收 ${itemById[key].name} · 返还现金 ¥${cash.toLocaleString('zh-CN')}`)
}
export function recycle(g: Game, key: Game['inventory'][number]): number {
  const cash = recycleCash(key)
  earn(g, cash)
  return cash
}
