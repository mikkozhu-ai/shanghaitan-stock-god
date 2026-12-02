import { roster, npcById } from '../content/roster'
import { equipment, services, statKeys, type PlaceId } from '../content/places'
import { assets } from '../content/assets'
import { hasPassive, assetById, announce, report, type Game } from './model'
import { clueChance, eligible, encounterChance, gain, maxEnergy, train } from './stats'
import { sequence } from './rng'
import { clueMail, unlock } from './mail'
export const topics = ['请教基本面', '核实市场传闻', '讨论风险敞口'] as const
export function strollPlace(g: Game, placeId: PlaceId, activityId: string) {
  const gear = placeId === 'mall' ? equipment.find(e => e.id === activityId) : undefined
  const service = services.find(s => s.placeId === placeId && s.id === activityId)
  if ((!service && !gear) || (gear && g.equipment.includes(gear.id))) return announce(g, '活动不可用或装备已持有')
  const cost = gear ? Math.round(gear.price * (1 - g.stats.charm / 500)) : service!.price
  const energy = service?.energy ?? 1
  if (g.energy < energy || g.cash < cost) return announce(g, '精力或现金不足')
  g.energy -= energy
  g.cash -= cost
  if (gear) {
    g.ledger.equipment += cost
    g.equipment.push(gear.id)
    for (const k of statKeys) gain(g, k, gear.bonus[k] ?? 0)
  } else if (service) {
    g.ledger.services += cost
    train(g, service.xp)
    g.energy = Math.min(maxEnergy(g), g.energy + service.recover)
  }
  const rng = sequence(g.rng)
  const list = roster.filter(n => n.encounterPlace === placeId && !g.contacts[n.id] && eligible(g, n))
  const weights = { red: 1, gold: 2, purple: 4, blue: 7, normal: 10 }
  let result = (gear?.name ?? service!.name) + ' · 花费 ' + cost + ' 元'
  if (list.length && rng.next() < encounterChance(g)) {
    let draw = rng.next() * list.reduce((sum, n) => sum + weights[n.tier], 0)
    const n = list.find(n => (draw -= weights[n.tier]) < 0)!
    unlock(g, n.id)
    result += ' · 结识' + n.name
  }
  g.rng = rng.state
  report(g, result)
}
export function interactNpc(g: Game, npcId: string, topicIndex: number, companyId?: string) {
  const n = npcById[npcId]
  if (!n || !g.contacts[npcId] || !Number.isInteger(topicIndex) || !topics[topicIndex]) return announce(g, '请先结识人物并选择话题')
  if (g.energy < 1) return announce(g, '约见需要1点精力')
  const rng = sequence(g.rng)
  if (!hasPassive(g, 'freeRide') || !['外滩', '陆家嘴'].includes(n.district) || rng.next() >= .2) g.energy--
  g.contacts[npcId] = Math.min(5, g.contacts[npcId] + 1 + (rng.next() < g.stats.charm / 200 ? 1 : 0))
  const assetId = companyId ?? n.companyAssetId ?? assets[Math.floor(rng.next() * assets.length)].id
  const weeks = rng.next() < clueChance(g) ? 4 : 2
  train(g, Object.fromEntries(n.focusStats.map(k => [k, 10 + topicIndex * 2])))
  g.rng = rng.state
  const clue = clueMail(g, npcId, assetId, weeks)
  report(g, n.name + ' · ' + topics[topicIndex] + ' · ' + assetById[assetId].name + ' ' + clue.keyword)
}
export function visitCompany(g: Game, assetId: string, topicIndex = 0) {
  const contact = assetById[assetId]?.contactIds.find(n => g.contacts[n])
  if (!contact) return announce(g, '请先结识该标的联络人')
  interactNpc(g, contact, topicIndex, assetId)
}
