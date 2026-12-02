import { assets, type Category } from '../content/assets'
import { events, traits, type Trait } from '../content/events'
import { regimes } from '../content/macro'
import { announce, assetById, itemById, MAX_ENERGY, report, type Game } from './model'
import { outlook, recordPrice } from './market'
import { periodAt, stamp } from './macro'
import { checkMargins } from './trading'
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
  g.cash += e.cash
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
  g.energy = Math.min(MAX_ENERGY, g.energy + 4)
  const rng = sequence(g.rng)
  const pool = (Object.keys(traits) as Trait[]).filter(t => !g.traits.includes(t))
  const trait = rng.next() < .35 ? pool[Math.floor(rng.next() * pool.length)] : undefined
  g.rng = rng.state
  report(g, '休整进修 · 精力恢复至 ' + g.energy + '。' + grow(g, trait))
}
export function useItem(g: Game, slot: number, id: string) {
  const key = g.inventory[slot]
  const a = assetById[id]
  if (g.ended || !key || !a) return
  const c = itemById[key]
  const q = g.quotes[id]
  if (g.perks[key]) return announce(g, '同类权益待兑现，请先使用已有权益')
  let result: string = c.desc
  switch (c.effectKind) {
    case 'creditIntel':
      if (!a.coupon) return announce(g, '请先选中固收标的')
      q.insight = (q.defaultLoss ? '本周减记 ' + Math.round(q.defaultLoss * 100) + '%' : '本周无违约减记') + ' · ' + outlook(g, id)
      result = q.insight
      break
    case 'catalyst': case 'bear':
      recordPrice(q, q.price * (c.effectKind === 'bear' ? .91 : 1.08))
      checkMargins(g)
      q.insight = outlook(g, id)
      result += ' ' + q.insight
      break
    case 'intel': q.insight = result = outlook(g, id); break
    case 'sectorIntel':
      for (const peer of assets.filter(p => p.category === a.category)) g.quotes[peer.id].insight = outlook(g, peer.id)
      break
    case 'energy': g.energy = Math.min(MAX_ENERGY, g.energy + 3); break
    case 'rebate': g.cash += 3000; break
    case 'dividend': g.cash += 60000; break
    case 'fortune': g.cash += 300000; break
    case 'macroIntel': {
      const next = g.script[g.script.indexOf(periodAt(g.script, g.week)) + 1]
      result = next ? stamp(next.start * 4) + ' 进入' + regimes[next.regime].name : '当前已是最后一个周期'
      break
    }
    case 'halfPrice':
      if (a.category !== 'alt' || a.down) return announce(g, '请选中卡牌或画作')
      g.perks[key] = id
      break
    case 'lowDown':
      if (!a.down || g.homes[id]) return announce(g, '请选中尚未持有的房产')
      g.perks[key] = id
      break
    case 'freeShort': case 'freeDouble': case 'freeTriple':
      if (a.category === 'alt') return announce(g, '该标的不支持融资融券')
      g.perks[key] = id
      break
    case 'freeFee': case 'shield': g.perks[key] = 'global'; break
    case 'discount': g.perks[key] = id; break
  }
  g.inventory.splice(slot, 1)
  report(g, c.name + ' · ' + (c.scope === 'target' ? a.name + ' ' : '') + result)
}
