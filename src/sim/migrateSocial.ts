import { circles, growth } from '../content/growth'
import { npcById } from '../content/roster'
import { findBondStory } from '../content/bonds'
import { socialRules } from '../content/social'
import { commissionById } from '../content/commissions'
import { favorCap } from './relationships'
import type { Game } from './model'

export function rankedContacts(g: Game) {
  const score = (id: string) => growth.network[npcById[id].tier] * g.contacts[id]
  return Object.keys(g.contacts).sort((a,b) => score(b) - score(a) || a.localeCompare(b)).slice(0, circles[g.circle].seats)
}
export function migrateSocial(g: Game) {
  g.crew = rankedContacts(g)
  g.relations = {}; g.favor = {}; g.socialPrices = {}
  for (const [id, lv] of Object.entries(g.contacts)) {
    g.favor[id] = g.crew.includes(id) ? 2 : 1
    g.relations[id] = { visits: lv >= 2 ? socialRules.visits : 0, recoveryWeek: g.week,
      commission: lv >= 3, helped: lv >= 5, friendWeek: lv >= 4 ? g.week : undefined }
  }
  for (const [id,p] of Object.entries(g.positions)) {
    if (p.signalNpcId && !p.signalId && p.openedAt !== undefined) {
      p.signalId = [...g.signals].reverse().find(s => s.assetId === id && s.sourceId === p.signalNpcId &&
        s.from <= p.openedAt! && s.until > p.openedAt! && s.direction === (p.side === 'long' ? 1 : -1))?.id
    }
  }
  for (const key of ['npcCooldown','npcMeetCounts']) Reflect.deleteProperty(g, key)
  for (const mail of g.inbox) {
    if (!mail.bondStoryKey || mail.reply) continue
    const [id, level] = mail.bondStoryKey.split(':')
    const story = findBondStory(id, Number(level))
    for (const c of mail.choices ?? []) c.label = story?.choices.find(o => o.id === c.id)?.label ?? c.label
  }
  for (const c of g.commissions ?? []) c.rewardLabel = commissionById[c.templateId].reward.label
}
function validProfitSignals(ids: string[] | undefined) {
  return ids === undefined || (Array.isArray(ids) && ids.length <= socialRules.profitSignals &&
    ids.every(id => typeof id === 'string') && new Set(ids).size === ids.length)
}
export function validSocial(g: Game) {
  const known = (id: string) => Object.hasOwn(g.contacts, id)
  const count = (v: number) => Number.isSafeInteger(v) && v >= 0
  return Array.isArray(g.crew) && g.crew.length <= circles[g.circle].seats && new Set(g.crew).size === g.crew.length &&
    g.crew.every(known) && Object.keys(g.contacts).every(id => count(g.favor[id]) && g.favor[id] <= favorCap(g) &&
      g.relations[id] && validProfitSignals(g.relations[id].profitSignals) && count(g.relations[id].visits) && count(g.relations[id].recoveryWeek)) &&
    Object.values(g.socialPrices).every(series => Array.isArray(series) && series.length <= socialRules.marketWeeks &&
      series.every(price => Number.isFinite(price) && price > 0)) &&
    (!g.hardship || (known(g.hardship.npcId) && g.inbox.some(m => m.id === g.hardship!.mailId && !m.reply)))
}
