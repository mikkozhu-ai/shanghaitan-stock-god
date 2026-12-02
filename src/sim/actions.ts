import { assets, type Category } from '../content/assets'
import { events, traits, type Trait } from '../content/events'
import { applyCard } from './cardEffects'
import { maxEnergy } from './stats'
import { earn } from './mail'
import { hasPassive, announce, assetById, itemById, report, type Game } from './model'
import { outlook } from './market'
import { sequence } from './rng'

function grow(g: Game, trait?: Trait) {
  if (!trait || g.traits.includes(trait)) return ''
  g.traits.push(trait)
  return ' 获得永久特质「' + traits[trait].name + '」：' + traits[trait].desc
}
function spend(g: Game, energy: number) {
  if (g.ended || g.table) return false
  if (g.energy < energy) {
    announce(g, '精力不足，需要 ' + energy + ' 点')
    return false
  }
  g.energy -= energy
  return true
}
export function encounter(g: Game) {
  if (!spend(g, 2)) return
  const rng = sequence(g.rng)
  const e = events[Math.floor(rng.next() * events.length)]
  g.rng = rng.state
  earn(g, e.cash)
  report(g, e.title + '｜' + e.story + (e.cash ? ' 收入 ¥' + e.cash + '。' : '') + grow(g, e.trait))
}
export function research(g: Game, category: Category) {
  if (!spend(g, g.traits.includes('diligent') ? 1 : 2)) return
  const rng = sequence(g.rng)
  const pool = assets.filter(a => a.category === category)
  const lines = Array.from({ length: 1 + Math.floor(rng.next() * 2) }, () => {
    const a = pool.splice(Math.floor(rng.next() * pool.length), 1)[0]
    const q = g.quotes[a.id]
    q.insight = outlook(g, a.id) + (a.coupon ? (q.defaultLoss ? ' · 减记预警' : ' · 本周无减记') : '')
    return a.name + ' ' + q.insight
  })
  g.rng = rng.state
  report(g, '实地调研 · ' + lines.join('；'))
}
export function rest(g: Game) {
  if (g.ended || g.table) return
  if (g.rested) return announce(g, '本周已进修，下周可再次安排')
  g.rested = true
  g.energy = Math.min(maxEnergy(g), g.energy + 4 + (hasPassive(g, 'restBonus') ? 1 : 0))
  const rng = sequence(g.rng)
  const pool = (Object.keys(traits) as Trait[]).filter(t => !g.traits.includes(t))
  const trait = rng.next() < .35 ? pool[Math.floor(rng.next() * pool.length)] : undefined
  g.rng = rng.state
  report(g, '休整进修 · 精力恢复至 ' + g.energy + '。' + grow(g, trait))
}
export function useItem(g: Game, slot: number, id: string) {
  const key = g.inventory[slot], a = assetById[id]
  if (g.ended || !key || !a) return
  const result = applyCard(g, key, a)
  if (result === false) return
  g.inventory.splice(slot, 1)
  report(g, itemById[key].name + ' · ' + (typeof result === 'string' ? result : itemById[key].shortDesc))
}
export function discardCard(g: Game, slot: number) {
  const key = g.inventory[slot]
  if (!key) return
  g.inventory.splice(slot, 1)
  recycle(g, key)
}
export function recycle(g: Game, key: Game['inventory'][number]) {
  g.swapFuel++
  if (itemById[key].tier >= 3) g.energy = Math.min(maxEnergy(g), g.energy + 2)
}
